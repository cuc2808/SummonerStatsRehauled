package app.dtos.matchdtos;

import java.util.List;
import java.util.Map;

/** Nullable presentation fields distinguish unknown data from a measured zero. */
public final class MatchAnalysisDTO {
    private MatchAnalysisDTO() {}
    public record Player(String puuid, String gameName, String tagLine, String championId, String championName,
                         Integer championLevel, String role, Integer teamId, Boolean win,
                         Integer kills, Integer deaths, Integer assists, Double kda, Integer cs, Double csPerMinute,
                         Integer gold, Double goldPerMinute, Integer damage, Integer damageTaken, Double damagePerMinute,
                         Double killParticipation, Integer visionScore, Integer wardsPlaced, Integer wardsDestroyed,
                         List<Integer> items, List<Integer> spells, List<Integer> runes) {}
    public record Team(Integer teamId, Boolean win, Long kills, Long gold, Boolean firstBlood, Map<String, Integer> objectives, Integer placement) {}
    public record Details(String matchId, String region, Integer queueId, String gameMode, String patch,
                          long gameCreation, long gameDuration, List<Player> participants, List<Team> teams) {}
    public record Card(String matchId, String region, Integer queueId, String gameMode, String patch,
                       long gameCreation, long gameDuration, Player player) {}
    public record Page(List<Card> matches, int offset, int limit, boolean hasMore) {}
}
