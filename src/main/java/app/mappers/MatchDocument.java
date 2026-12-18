package app.mappers;

import com.fasterxml.jackson.databind.JsonNode;
import app.entities.*;
import app.exceptions.RiotApiException;
import io.javalin.http.HttpStatus;
import java.util.*;

/** Validates the archive boundary and projects only fields needed for indexed statistics.
 * The original JSON is stored separately so unknown Riot fields are retained.
 */
public record MatchDocument(MatchRecord record, List<MatchParticipant> participants, List<MatchBan> bans) {
    public static MatchDocument from(String matchId, JsonNode json) {
        require(json != null && json.isObject());
        JsonNode info = json.path("info");
        require(matchId.equals(json.path("metadata").path("matchId").asText()));
        JsonNode roster = json.path("metadata").path("participants");
        require(roster.isArray() && !roster.isEmpty());
        require(info.path("participants").isArray() && !info.path("participants").isEmpty());
        require(info.path("teams").isArray() && !info.path("teams").isEmpty());
        require(info.path("gameDuration").isIntegralNumber() && info.path("gameDuration").canConvertToLong() && info.path("gameDuration").asLong() > 0);
        require(info.path("gameCreation").isIntegralNumber() && info.path("gameCreation").canConvertToLong() && info.path("gameCreation").asLong() > 0);
        require(integer(info, "queueId") != null && integer(info, "mapId") != null);
        require(info.path("gameVersion").isTextual() && !info.path("gameVersion").asText().isBlank());
        require(info.path("gameMode").isTextual() && !info.path("gameMode").asText().isBlank());
        require(matchId.contains("_") && matchId.substring(0, matchId.indexOf('_')).equals(info.path("platformId").asText()));

        MatchRecord record = new MatchRecord();
        record.setMatchId(matchId);
        record.setPlatformId(info.path("platformId").asText());
        record.setQueueId(info.path("queueId").intValue());
        record.setGameMode(info.path("gameMode").asText());
        String[] version = info.path("gameVersion").asText().split("\\.");
        require(version.length >= 2);
        record.setPatch(version[0] + "." + version[1]);
        record.setGameCreation(info.path("gameCreation").longValue());
        record.setGameDuration(info.path("gameDuration").longValue());
        record.setDetailsJson(json.toString());

        Set<Integer> teams = new HashSet<>();
        Set<String> banKeys = new HashSet<>();
        List<MatchBan> bans = new ArrayList<>();
        for (JsonNode team : info.path("teams")) {
            Integer teamId = integer(team, "teamId");
            require(teamId != null && teams.add(teamId) && team.path("win").isBoolean());
            JsonNode teamBans = team.path("bans");
            require(teamBans.isMissingNode() || teamBans.isNull() || teamBans.isArray());
            for (JsonNode ban : teamBans) {
                Integer turn = integer(ban, "pickTurn"), champion = integer(ban, "championId");
                require(turn != null && champion != null && banKeys.add(teamId + "/" + turn));
                MatchBan row = new MatchBan();
                row.setMatchId(matchId); row.setTeamId(teamId);
                row.setPickTurn(turn); row.setChampionId(champion);
                bans.add(row); // Keep -1 (no ban); eligibility remains visible in raw JSON.
            }
        }
        List<MatchParticipant> participants = new ArrayList<>();
        Set<String> puuids = new HashSet<>();
        Set<Integer> participantIds = new HashSet<>();
        for (JsonNode p : info.path("participants")) {
            String puuid = p.path("puuid").asText("");
            Integer participantId = integer(p, "participantId"), teamId = MatchTeams.teamId(info, p);
            require(!puuid.isBlank() && puuids.add(puuid));
            require(participantId != null && participantIds.add(participantId) && teamId != null
                    && (MatchTeams.isArena(info) ? integer(p, "teamId") != null : teams.contains(teamId)));
            MatchParticipant row = new MatchParticipant();
            row.setMatchId(matchId); row.setPuuid(puuid); row.setParticipantId(participantId);
            row.setTeamId(teamId); row.setChampionId(integer(p, "championId"));
            row.setChampionName(text(p, "championName")); row.setTeamPosition(text(p, "teamPosition"));
            row.setWin(bool(p, "win")); row.setKills(integer(p, "kills"));
            row.setDeaths(integer(p, "deaths")); row.setAssists(integer(p, "assists"));
            row.setLaneMinions(integer(p, "totalMinionsKilled"));
            row.setNeutralMinions(integer(p, "neutralMinionsKilled"));
            row.setGoldEarned(integer(p, "goldEarned"));
            row.setDamageToChampions(integer(p, "totalDamageDealtToChampions"));
            row.setDamageTaken(integer(p, "totalDamageTaken")); row.setVisionScore(integer(p, "visionScore"));
            row.setWardsPlaced(integer(p, "wardsPlaced")); row.setWardsKilled(integer(p, "wardsKilled"));
            row.setEarlySurrender(bool(p, "gameEndedInEarlySurrender"));
            participants.add(row);
        }
        Set<String> expected = new HashSet<>();
        for (JsonNode player : roster) require(player.isTextual() && expected.add(player.textValue()));
        require(expected.equals(puuids));
        return new MatchDocument(record, participants, bans);
    }

    private static Integer integer(JsonNode node, String field) {
        return node.path(field).isIntegralNumber() && node.path(field).canConvertToInt() ? node.path(field).intValue() : null;
    }
    private static String text(JsonNode node, String field) {
        return node.path(field).isTextual() ? node.path(field).textValue() : null;
    }
    private static Boolean bool(JsonNode node, String field) {
        return node.path(field).isBoolean() ? node.path(field).booleanValue() : null;
    }
    private static void require(boolean valid) {
        if (!valid) throw new RiotApiException(HttpStatus.BAD_GATEWAY, "Riot API returned incomplete or inconsistent match data.");
    }
}
