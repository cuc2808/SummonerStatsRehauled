package app.mappers;

import app.dtos.matchdtos.TimelineDTO;
import app.dtos.matchdtos.TimelineDTO.*;
import app.exceptions.RiotApiException;
import com.fasterxml.jackson.databind.JsonNode;
import io.javalin.http.HttpStatus;
import java.util.*;

/** Validates the archive boundary and derives team curves from real frame measurements. */
public final class TimelineMapper {
    public TimelineDTO map(String id, JsonNode match, JsonNode timeline) {
        require(timeline != null && id.equals(timeline.path("metadata").path("matchId").asText()));
        Map<Integer, Participant> roster = new TreeMap<>();
        for (JsonNode p : match.path("info").path("participants")) {
            Integer number = integer(p, "participantId"), team = integer(p, "teamId");
            require(number != null && number > 0 && team != null && (team == 100 || team == 200));
            require(roster.put(number, new Participant(number, p.path("puuid").asText(), team, p.path("championName").asText(""),
                    p.path("riotIdGameName").asText(""), p.path("riotIdTagline").asText(""))) == null);
        }
        require(!roster.isEmpty() && roster.size() <= 20);
        Set<String> expected = new HashSet<>();
        roster.values().forEach(p -> { require(!p.puuid().isBlank() && expected.add(p.puuid())); });
        Set<String> actual = new HashSet<>();
        JsonNode ids = timeline.path("metadata").path("participants");
        require(ids.isArray() && ids.size() == expected.size());
        ids.forEach(p -> require(p.isTextual() && actual.add(p.asText())));
        require(actual.equals(expected));
        JsonNode frames = timeline.path("info").path("frames");
        require(frames.isArray() && !frames.isEmpty() && frames.size() <= 1000);
        List<Event> events = new ArrayList<>();
        long previous = -1;
        for (JsonNode frame : frames) {
            long timestamp = time(frame);
            require(timestamp > previous);
            previous = timestamp;
            require(frame.path("participantFrames").isObject() && frame.path("events").isArray());
            for (JsonNode event : frame.path("events")) {
                long when = time(event);
                String type = event.path("type").asText("");
                require(!type.isBlank());
                if (!Set.of("CHAMPION_KILL", "ELITE_MONSTER_KILL", "BUILDING_KILL", "ITEM_PURCHASED",
                        "ITEM_SOLD", "ITEM_UNDO", "SKILL_LEVEL_UP", "CHAMPION_SPECIAL_KILL").contains(type)) continue;
                Integer actor = integer(event, type.startsWith("ITEM_") || type.equals("SKILL_LEVEL_UP") ? "participantId" : "killerId");
                if (actor != null && !roster.containsKey(actor)) actor = null; // 0 is an environment kill.
                Integer victim = integer(event, "victimId");
                if (victim != null && !roster.containsKey(victim)) victim = null;
                Integer team = integer(event, "killerTeamId");
                if (actor != null) team = roster.get(actor).teamId();
                if (team == null && type.equals("BUILDING_KILL")) {
                    Integer owner = integer(event, "teamId");
                    if (owner != null && (owner == 100 || owner == 200)) team = owner == 100 ? 200 : 100;
                }
                if (team != null && team != 100 && team != 200) team = null;
                List<Integer> assists = new ArrayList<>();
                for (JsonNode assist : event.path("assistingParticipantIds"))
                    if (assist.isInt() && roster.containsKey(assist.intValue())) assists.add(assist.intValue());
                String detail = switch (type) {
                    case "ELITE_MONSTER_KILL" -> event.path("monsterType").asText("") + " " + event.path("monsterSubType").asText("");
                    case "BUILDING_KILL" -> event.path("buildingType").asText("") + " " + event.path("towerType").asText("") + " " + event.path("laneType").asText("");
                    case "CHAMPION_SPECIAL_KILL" -> event.path("killType").asText("");
                    case "SKILL_LEVEL_UP" -> event.path("levelUpType").asText("");
                    default -> "";
                };
                events.add(new Event(when, type, actor, victim, team, integer(event, "itemId"),
                        integer(event, "beforeId"), integer(event, "afterId"), integer(event, "skillSlot"), detail.strip(), List.copyOf(assists)));
                require(events.size() <= 100000);
            }
        }
        events.sort(Comparator.comparingLong(Event::timestamp)); // Stable for purchases/undo at the same instant.
        List<Point> points = new ArrayList<>();
        long blueKills = 0, redKills = 0;
        int cursor = 0;
        for (JsonNode frame : frames) {
            long timestamp = time(frame);
            while (cursor < events.size() && events.get(cursor).timestamp() <= timestamp) {
                Event event = events.get(cursor++);
                if (playerKill(event, roster)) {
                    if (event.teamId() == 100) blueKills++; else redKills++;
                }
            }
            JsonNode measurements = frame.path("participantFrames");
            Long bg = sum(measurements, roster, 100, "totalGold"), rg = sum(measurements, roster, 200, "totalGold");
            Long bx = sum(measurements, roster, 100, "xp"), rx = sum(measurements, roster, 200, "xp");
            points.add(new Point(timestamp, bg, rg, difference(bg, rg), bx, rx, difference(bx, rx), blueKills, redKills));
        }
        Event first = events.stream().filter(e -> e.type().equals("CHAMPION_SPECIAL_KILL") && e.detail().equals("KILL_FIRST_BLOOD")).findFirst()
                .orElseGet(() -> events.stream().filter(e -> playerKill(e, roster)).findFirst().orElse(null));
        return new TimelineDTO(id, List.copyOf(roster.values()), List.copyOf(points), List.copyOf(events), first);
    }
    private boolean playerKill(Event e, Map<Integer, Participant> roster) {
        return e.type().equals("CHAMPION_KILL") && e.actorId() != null && e.victimId() != null
                && e.teamId() != null && roster.get(e.actorId()).teamId() != roster.get(e.victimId()).teamId();
    }
    private Long sum(JsonNode frames, Map<Integer, Participant> roster, int team, String field) {
        long sum = 0; boolean found = false;
        for (Participant p : roster.values()) if (p.teamId() == team) {
            found = true;
            JsonNode frame = frames.path("" + p.id()), value = frame.path(field);
            if (!value.isIntegralNumber() || !value.canConvertToLong() || value.asLong() < 0 || value.asLong() > 1000000000L) return null;
            if (integer(frame, "participantId") == null || integer(frame, "participantId") != p.id()) return null;
            sum += value.asLong();
        }
        return found ? sum : null;
    }
    private static Long difference(Long a, Long b) { return a == null || b == null ? null : a - b; }
    private static Integer integer(JsonNode n, String key) {
        JsonNode value = n.path(key);
        return value.isIntegralNumber() && value.canConvertToInt() ? value.intValue() : null;
    }
    private static long time(JsonNode n) {
        JsonNode value = n.path("timestamp");
        require(value.isIntegralNumber() && value.canConvertToLong() && value.asLong() >= 0 && value.asLong() <= 86400000L);
        return value.asLong();
    }
    private static void require(boolean valid) {
        if (!valid) throw new RiotApiException(HttpStatus.BAD_GATEWAY, "The external API returned an invalid or mismatching match timeline.");
    }
}
