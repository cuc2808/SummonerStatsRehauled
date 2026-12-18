package app.support;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

/** Deliberately small synthetic data for tests only; never used in application responses. */
public final class MatchFixture {
    private static final ObjectMapper JSON = new ObjectMapper();
    private MatchFixture() {}

    public static ObjectNode match(String matchId) {
        ObjectNode root = JSON.createObjectNode();
        var metadata = root.putObject("metadata");
        metadata.put("matchId", matchId).put("dataVersion", "2");
        var ids = metadata.putArray("participants");
        var info = root.putObject("info");
        info.put("platformId", matchId.split("_")[0]).put("gameCreation", 1700000000000L)
                .put("gameDuration", 1800).put("gameEndTimestamp", 1700001800000L)
                .put("gameVersion", "16.24.123.456").put("gameMode", "CLASSIC")
                .put("queueId", 420).put("mapId", 11).put("futureRiotField", "keep me");
        var participants = info.putArray("participants");
        for (int i = 1; i <= 10; i++) {
            ids.add("player-" + i);
            var p = participants.addObject();
            p.put("participantId", i).put("puuid", "player-" + i)
                    .put("teamId", i <= 5 ? 100 : 200).put("win", i <= 5)
                    .put("championId", i == 1 ? 103 : 86).put("championName", i == 1 ? "Ahri" : "Garen")
                    .put("teamPosition", "MIDDLE").put("riotIdGameName", "Player " + i).put("riotIdTagline", "TEST")
                    .put("kills", 7).put("deaths", 2).put("assists", 8).put("totalMinionsKilled", 180)
                    .put("neutralMinionsKilled", 20).put("goldEarned", 12000)
                    .put("totalDamageDealtToChampions", 25000).put("totalDamageTaken", 21000)
                    .put("visionScore", 23).put("wardsPlaced", 10).put("wardsKilled", 3)
                    .put("gameEndedInEarlySurrender", false).put("item0", 1001).put("summoner1Id", 4);
            p.putObject("perks").putArray("styles").addObject().put("style", 8000);
        }
        var teams = info.putArray("teams");
        for (int teamId : new int[]{100, 200}) {
            var team = teams.addObject();
            team.put("teamId", teamId).put("win", teamId == 100);
            team.putObject("objectives").putObject("dragon").put("first", true).put("kills", 3);
            var bans = team.putArray("bans");
            for (int i = 1; i <= 5; i++) bans.addObject().put("pickTurn", i).put("championId", i == 5 ? -1 : i);
        }
        return root;
    }
}
