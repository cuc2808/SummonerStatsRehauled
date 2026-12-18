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
    /** Mirrors the 18-player Arena layout: aggregate teams 100/0, player cohorts 100/200. */
    public static ObjectNode arena(String matchId) {
        var root = match(matchId);
        var info = (ObjectNode) root.path("info");
        info.put("gameMode", "CHERRY").put("queueId", 1740).put("mapId", 30);
        var template = (ObjectNode) info.path("participants").get(0);
        var players = info.putArray("participants");
        var roster = ((ObjectNode) root.path("metadata")).putArray("participants");
        for (int i = 1; i <= 18; i++) {
            int subteam = (i - 1) / 3 + 1;
            var player = template.deepCopy();
            player.put("participantId", i).put("puuid", "player-" + i).put("riotIdGameName", "Player " + i)
                    .put("teamId", subteam <= 3 ? 100 : 200).put("win", subteam <= 3)
                    .put("playerSubteamId", subteam).put("placement", subteam).put("subteamPlacement", subteam);
            players.add(player); roster.add("player-" + i);
        }
        var teams = info.putArray("teams");
        teams.addObject().put("teamId", 100).put("win", true).putArray("bans");
        teams.addObject().put("teamId", 0).put("win", false).putArray("bans");
        return root;
    }

}
