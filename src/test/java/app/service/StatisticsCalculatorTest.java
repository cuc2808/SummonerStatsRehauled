package app.service;

import app.daos.StatisticsDAO.Game;
import app.entities.MatchParticipant;
import app.service.StatisticsCalculator.Observation;
import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class StatisticsCalculatorTest {
    @Test void averagesPerGameRatesRatherThanRatiosOfTotals() {
        var a = row(600, 6, 0, 4, 6000, true, 20L);
        var b = row(1200, 2, 2, 4, 8000, false, 20L);
        var stats = StatisticsCalculator.summarize(List.of(a, b));
        assertEquals(2, stats.gamesPlayed()); assertEquals(1, stats.wins()); assertEquals(1, stats.losses());
        assertEquals(50, stats.winRate(), 0.00001);
        assertEquals(6.5, stats.averageKda(), 0.00001);
        assertEquals(7.5, stats.csPerMinute(), 0.00001);
        assertEquals(500, stats.goldPerMinute(), 0.00001);
        assertEquals(900, stats.damagePerMinute(), 0.00001);
        assertEquals(40, stats.killParticipation(), 0.00001);
        assertEquals(2, stats.metricSamples().averageKda());
    }

    @Test void unknownAndNegativeValuesDoNotBecomeZerosOrPoisonOtherMetrics() {
        var unknown = row(1200, 2, 0, 4, null, null, null);
        unknown.player().setLaneMinions(null); unknown.player().setDeaths(-1);
        var stats = StatisticsCalculator.summarize(List.of(unknown));
        assertEquals(1, stats.gamesPlayed()); assertNull(stats.winRate()); assertNull(stats.averageKda());
        assertNull(stats.csPerMinute()); assertNull(stats.goldPerMinute()); assertNull(stats.killParticipation());
        assertEquals(600, stats.damagePerMinute(), 0.00001);
        assertEquals(0, stats.metricSamples().winRate()); assertEquals(1, stats.metricSamples().damagePerMinute());
    }

    @Test void zeroDurationAndZeroTeamKillsNeverDivideByZero() {
        var zero = row(0, 0, 0, 0, 0, false, 0L);
        var stats = StatisticsCalculator.summarize(List.of(zero));
        assertEquals(0, stats.averageKda()); assertEquals(0, stats.winRate());
        assertNull(stats.csPerMinute()); assertNull(stats.goldPerMinute()); assertNull(stats.damagePerMinute());
        assertNull(stats.killParticipation());
        var inconsistent = row(600, 6, 0, 4, 100, true, 1L);
        assertNull(StatisticsCalculator.summarize(List.of(inconsistent)).killParticipation());
    }

    @Test void emptySamplesHaveNullRatesAndEmptyBucketsNotFabricatedPerformance() {
        var stats = StatisticsCalculator.summarize(List.of());
        assertEquals(0, stats.gamesPlayed()); assertNull(stats.winRate()); assertNull(stats.averageKda());
        assertNull(stats.csPerMinute()); assertNull(stats.killParticipation());
        assertTrue(StatisticsCalculator.durationBuckets(List.of()).stream().allMatch(b -> b.gamesPlayed() == 0 && b.winRate() == null));
    }

    @Test void durationBucketsHaveInclusiveStartsExclusiveEndsAndKnownResultCounts() {
        var rows = List.of(row(1199, 0, 0, 0, 0, true, 0L), row(1200, 0, 0, 0, 0, false, 0L),
                row(1500, 0, 0, 0, 0, null, 0L), row(1800, 0, 0, 0, 0, true, 0L),
                row(2100, 0, 0, 0, 0, false, 0L), row(2400, 0, 0, 0, 0, true, 0L));
        var buckets = StatisticsCalculator.durationBuckets(rows);
        assertEquals(6, buckets.size()); assertTrue(buckets.stream().allMatch(b -> b.gamesPlayed() == 1));
        assertEquals(100, buckets.getFirst().winRate()); assertEquals(0, buckets.get(1).winRate());
        assertNull(buckets.get(2).winRate()); assertEquals(0, buckets.get(2).resultSamples());
        assertNull(buckets.getLast().toMinutes());
    }

    @Test void largeIntegerValuesDoNotOverflowBeforeDivision() {
        var large = row(600, Integer.MAX_VALUE, Integer.MAX_VALUE, Integer.MAX_VALUE, Integer.MAX_VALUE, true, 2L * Integer.MAX_VALUE);
        large.player().setLaneMinions(Integer.MAX_VALUE); large.player().setNeutralMinions(Integer.MAX_VALUE);
        var stats = StatisticsCalculator.summarize(List.of(large));
        assertEquals(2, stats.averageKda()); assertEquals(100, stats.killParticipation());
        assertTrue(stats.csPerMinute() > 0 && Double.isFinite(stats.csPerMinute()));
    }

    private Observation row(long seconds, Integer kills, Integer deaths, Integer assists, Integer gold, Boolean win, Long teamKills) {
        var p = new MatchParticipant(); p.setKills(kills); p.setDeaths(deaths); p.setAssists(assists);
        p.setGoldEarned(gold); p.setWin(win); p.setLaneMinions(80); p.setNeutralMinions(20); p.setDamageToChampions(12000);
        return new Observation(p, new Game("EUN1_1", 1, seconds, true), teamKills);
    }
}
