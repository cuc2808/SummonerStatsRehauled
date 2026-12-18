package app.mappers;

import com.fasterxml.jackson.databind.JsonNode;

/** Arena's teamId describes result cohorts; playerSubteamId identifies actual teammates. */
public final class MatchTeams {
    private MatchTeams() {}
    public static boolean isArena(JsonNode info) { return "CHERRY".equals(info.path("gameMode").asText()); }
    public static Integer teamId(JsonNode info, JsonNode player) {
        JsonNode value = player.path(isArena(info) ? "playerSubteamId" : "teamId");
        return value.isIntegralNumber() && value.canConvertToInt() && value.intValue() > 0 ? value.intValue() : null;
    }
}
