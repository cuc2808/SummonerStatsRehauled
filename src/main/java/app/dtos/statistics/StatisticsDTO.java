package app.dtos.statistics;

import app.service.StatisticsFilter;
import java.util.List;

/** Presentation contracts, separate from Riot responses and season-ranked win rates. */
public final class StatisticsDTO {
    private StatisticsDTO() {}

    public record ChampionReference(String id, int key, String name) {}
    public record MetricSamples(long winRate, long averageKda, long csPerMinute,
                                long goldPerMinute, long damagePerMinute, long killParticipation) {}
    public record Summary(long gamesPlayed, long wins, long losses, Double winRate, Double averageKda,
                          Double csPerMinute, Double goldPerMinute, Double damagePerMinute,
                          Double killParticipation, MetricSamples metricSamples) {}
    public record Sample(String scope, StatisticsFilter filters, long availableGames,
                         int gamesUsed, boolean truncated, boolean lowSample) {}
    public record DurationBucket(int fromMinutes, Integer toMinutes, long gamesPlayed, long wins,
                                 long resultSamples, Double winRate) {}
    public record ChampionPerformance(ChampionReference champion, Summary statistics) {}
    public record Player(String puuid, Sample sample, Summary statistics,
                         List<ChampionPerformance> champions, List<DurationBucket> winrateByDuration) {}
    public record Matchup(ChampionReference champion, long gamesPlayed, long wins, Double winRate) {}
    public record ChampionStatistics(ChampionReference champion, Sample sample, Summary statistics,
                                     long totalRelevantGames, long pickedGames, Double pickRate,
                                     long gamesWithBans, long bannedGames, Double banRate,
                                     List<Matchup> strongAgainst, List<Matchup> weakAgainst,
                                     List<DurationBucket> winrateByDuration) {}
}
