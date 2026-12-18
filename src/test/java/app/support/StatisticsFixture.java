package app.support;

import com.fasterxml.jackson.databind.node.ObjectNode;

public final class StatisticsFixture {
    public static final long BASE = 1764547200000L; // 2025-12-01T00:00:00Z, deterministic test time.
    private StatisticsFixture() {}
    public static ObjectNode match(String id, long seconds, long created) {
        var json = MatchFixture.match(id);
        json.withObject("info").put("gameDuration", seconds).put("gameCreation", created);
        String[] roles = {"MIDDLE", "TOP", "JUNGLE", "BOTTOM", "UTILITY"};
        for (int i = 0; i < 10; i++) {
            var p = player(json, i);
            p.put("teamPosition", roles[i % 5]);
            p.put("kills", i == 0 ? 6 : i == 1 ? 14 : 0).put("deaths", 0).put("assists", i == 0 ? 4 : 0)
                    .put("totalMinionsKilled", 80).put("neutralMinionsKilled", 20)
                    .put("goldEarned", 6000).put("totalDamageDealtToChampions", 12000);
        }
        player(json, 5).put("championId", 99).put("championName", "Lux");
        return json;
    }
    public static ObjectNode player(ObjectNode json, int index) {
        return (ObjectNode) json.path("info").path("participants").get(index);
    }
}
