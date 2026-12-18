package app.service;

import app.daos.StatisticsDAO.Game;
import app.dtos.statistics.StatisticsDTO.*;
import app.entities.MatchParticipant;
import java.util.*;

/** Pure calculations. Each valid participant-game contributes equally to an average. */
public final class StatisticsCalculator {
    private StatisticsCalculator() {}
    public record Observation(MatchParticipant player, Game game, Long teamKills) {}

    public static Summary summarize(List<Observation> rows) {
        long wins = 0, losses = 0;
        Average kda = new Average(), cs = new Average(), gold = new Average(), damage = new Average(), participation = new Average();
        for (Observation row : rows) {
            MatchParticipant p = row.player();
            if (Boolean.TRUE.equals(p.getWin())) wins++;
            if (Boolean.FALSE.equals(p.getWin())) losses++;
            if (valid(p.getKills(), p.getAssists(), p.getDeaths()))
                kda.add(((double) p.getKills() + p.getAssists()) / Math.max(1, p.getDeaths()));
            double minutes = row.game().seconds() / 60.0;
            if (minutes > 0) {
                if (valid(p.getLaneMinions(), p.getNeutralMinions())) cs.add(((double) p.getLaneMinions() + p.getNeutralMinions()) / minutes);
                if (valid(p.getGoldEarned())) gold.add(p.getGoldEarned() / minutes);
                if (valid(p.getDamageToChampions())) damage.add(p.getDamageToChampions() / minutes);
            }
            if (valid(p.getKills(), p.getAssists()) && row.teamKills() != null && row.teamKills() > 0) {
                double involvement = (double) p.getKills() + p.getAssists();
                if (involvement <= row.teamKills()) participation.add(involvement / row.teamKills() * 100);
            }
        }
        return new Summary(rows.size(), wins, losses, percent(wins, wins + losses), kda.value(), cs.value(),
                gold.value(), damage.value(), participation.value(),
                new MetricSamples(wins + losses, kda.count, cs.count, gold.count, damage.count, participation.count));
    }

    public static List<DurationBucket> durationBuckets(List<Observation> rows) {
        int[] starts = {0, 20, 25, 30, 35, 40};
        List<DurationBucket> result = new ArrayList<>();
        for (int i = 0; i < starts.length; i++) {
            int from = starts[i];
            Integer to = i == starts.length - 1 ? null : starts[i + 1];
            List<Observation> bucket = rows.stream().filter(row -> row.game().seconds() >= from * 60L
                    && (to == null || row.game().seconds() < to * 60L)).toList();
            long wins = bucket.stream().filter(row -> Boolean.TRUE.equals(row.player().getWin())).count();
            long known = bucket.stream().filter(row -> row.player().getWin() != null).count();
            result.add(new DurationBucket(from, to, bucket.size(), wins, known, percent(wins, known)));
        }
        return List.copyOf(result);
    }

    public static Double percent(long numerator, long denominator) {
        return denominator > 0 ? (double) numerator / denominator * 100 : null;
    }
    private static boolean valid(Integer... values) {
        return Arrays.stream(values).allMatch(value -> value != null && value >= 0);
    }
    private static final class Average {
        private double sum;
        private long count;
        void add(double value) { if (Double.isFinite(value)) { sum += value; count++; } }
        Double value() { return count == 0 ? null : sum / count; }
    }
}
