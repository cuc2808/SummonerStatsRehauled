package app.mappers;

import app.dtos.matchdtos.MatchAnalysisDTO.*;
import app.dtos.statistics.StatisticsDTO.ChampionReference;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.*;

/** All derived match metrics are calculated here, never in the frontend. */
public final class MatchAnalysisMapper {
    public Details map(JsonNode root, Map<Integer, ChampionReference> catalog) {
        JsonNode info = root.path("info");
        long seconds = info.path("gameDuration").asLong();
        List<Player> players = new ArrayList<>();
        for (JsonNode p : info.path("participants")) {
            Integer kills = number(p, "kills"), assists = number(p, "assists"), deaths = number(p, "deaths");
            Integer cs = sum(number(p, "totalMinionsKilled"), number(p, "neutralMinionsKilled"));
            Integer gold = number(p, "goldEarned"), damage = number(p, "totalDamageDealtToChampions");
            Long teamKills = teamTotal(info, MatchTeams.teamId(info, p), "kills");
            Double participation = kills == null || assists == null || teamKills == null || teamKills == 0
                    || (long) kills + assists > teamKills ? null : ((double) kills + assists) / teamKills * 100;
            Integer championKey = number(p, "championId");
            ChampionReference champion = championKey == null ? null : catalog.get(championKey);
            List<Integer> items = new ArrayList<>(), spells = new ArrayList<>(), runes = new ArrayList<>();
            for (int i = 0; i < 7; i++) items.add(number(p, "item" + i));
            spells.add(number(p, "summoner1Id")); spells.add(number(p, "summoner2Id"));
            for (JsonNode style : p.path("perks").path("styles")) for (JsonNode selection : style.path("selections")) {
                Integer rune = number(selection, "perk"); if (rune != null && rune > 0) runes.add(rune);
            }
            for (String shard : List.of("offense", "flex", "defense")) {
                Integer rune = number(p.path("perks").path("statPerks"), shard);
                if (rune != null && rune > 0) runes.add(rune);
            }
            players.add(new Player(text(p, "puuid"), text(p, "riotIdGameName"), text(p, "riotIdTagline"),
                    champion == null ? null : champion.id(), champion == null ? text(p, "championName") : champion.name(),
                    number(p, "champLevel"), text(p, "teamPosition"), MatchTeams.teamId(info, p), bool(p, "win"), kills, deaths, assists,
                    kills == null || assists == null || deaths == null ? null : ((double) kills + assists) / Math.max(1, deaths),
                    cs, perMinute(cs, seconds), gold, perMinute(gold, seconds), damage, number(p, "totalDamageTaken"),
                    perMinute(damage, seconds), participation, number(p, "visionScore"), number(p, "wardsPlaced"),
                    number(p, "wardsKilled"), items, spells, runes));
        }
        List<Team> teams = new ArrayList<>();
        if (MatchTeams.isArena(info)) {
            Map<Integer, List<JsonNode>> subteams = new TreeMap<>();
            for (JsonNode player : info.path("participants"))
                subteams.computeIfAbsent(MatchTeams.teamId(info, player), ignored -> new ArrayList<>()).add(player);
            subteams.forEach((id, members) -> {
                Set<Integer> placements = new HashSet<>();
                Set<Boolean> results = new HashSet<>();
                for (JsonNode member : members) {
                    Integer placement = number(member, "subteamPlacement");
                    if (placement == null) placement = number(member, "placement");
                    placements.add(placement); results.add(bool(member, "win"));
                }
                teams.add(new Team(id, results.size() == 1 ? results.iterator().next() : null,
                        teamTotal(info, id, "kills"), teamTotal(info, id, "goldEarned"), null, Map.of(),
                        placements.size() == 1 ? placements.iterator().next() : null));
            });
        } else for (JsonNode team : info.path("teams")) {
            Integer id = number(team, "teamId");
            Map<String, Integer> objectives = new LinkedHashMap<>();
            team.path("objectives").fields().forEachRemaining(entry -> {
                Integer count = number(entry.getValue(), "kills"); if (count != null) objectives.put(entry.getKey(), count);
            });
            teams.add(new Team(id, bool(team, "win"), teamTotal(info, id, "kills"),
                    teamTotal(info, id, "goldEarned"), bool(team.path("objectives").path("champion"), "first"), objectives, null));
        }
        String version = info.path("gameVersion").asText("");
        String[] parts = version.split("\\.");
        return new Details(root.path("metadata").path("matchId").asText(), info.path("platformId").asText().toLowerCase(Locale.ROOT),
                number(info, "queueId"), text(info, "gameMode"), parts.length >= 2 ? parts[0] + "." + parts[1] : null,
                info.path("gameCreation").asLong(), seconds, players, teams);
    }
    public Card card(Details match, String puuid) {
        return new Card(match.matchId(), match.region(), match.queueId(), match.gameMode(), match.patch(), match.gameCreation(),
                match.gameDuration(), match.participants().stream().filter(p -> puuid.equals(p.puuid())).findFirst().orElseThrow());
    }
    private static Long teamTotal(JsonNode info, Integer teamId, String field) {
        if (teamId == null) return null;
        long sum = 0; boolean found = false;
        for (JsonNode p : info.path("participants")) if (teamId.equals(MatchTeams.teamId(info, p))) {
            Integer value = number(p, field); if (value == null) return null;
            sum += value; found = true;
        }
        return found ? sum : null;
    }
    private static Integer sum(Integer a, Integer b) {
        return a == null || b == null || (long) a + b > Integer.MAX_VALUE ? null : a + b;
    }
    private static Double perMinute(Integer value, long seconds) { return value == null || seconds <= 0 ? null : value / (seconds / 60.0); }
    private static Integer number(JsonNode node, String field) {
        JsonNode n = node.path(field); return n.isIntegralNumber() && n.canConvertToInt() && n.intValue() >= 0 ? n.intValue() : null;
    }
    private static String text(JsonNode node, String field) { return node.path(field).isTextual() ? node.path(field).textValue() : null; }
    private static Boolean bool(JsonNode node, String field) { return node.path(field).isBoolean() ? node.path(field).booleanValue() : null; }
}
