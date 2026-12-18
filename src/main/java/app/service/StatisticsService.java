package app.service;

import app.daos.StatisticsDAO;
import app.daos.StatisticsDAO.Dataset;
import app.dtos.statistics.StatisticsDTO.*;
import app.entities.MatchParticipant;
import app.exceptions.ApiException;
import app.service.StatisticsCalculator.Observation;
import io.javalin.http.HttpStatus;
import java.util.*;
import java.util.stream.Collectors;

public class StatisticsService {
    private final StatisticsDAO dao;
    public StatisticsService() { this(new StatisticsDAO()); }
    public StatisticsService(StatisticsDAO dao) { this.dao = dao; }

    public Player player(String puuid, StatisticsFilter filter) {
        if (puuid == null || !puuid.matches("[A-Za-z0-9_-]{1,255}"))
            throw new ApiException(HttpStatus.BAD_REQUEST, "A valid puuid is required.");
        Dataset data = dao.load(puuid, filter);
        ChampionReference selected = filter.champion() == null ? null : champion(data, filter.champion());
        List<Observation> rows = observations(data).stream().filter(row -> puuid.equals(row.player().getPuuid()))
                .filter(row -> selected == null || Objects.equals(row.player().getChampionId(), selected.key()))
                .filter(row -> filter.role() == null || filter.role().equals(row.player().getTeamPosition())).toList();
        Map<Integer, List<Observation>> groups = rows.stream().filter(row -> row.player().getChampionId() != null)
                .collect(Collectors.groupingBy(row -> row.player().getChampionId()));
        List<ChampionPerformance> champions = groups.entrySet().stream()
                .map(entry -> new ChampionPerformance(reference(data, entry.getValue().getFirst().player()), StatisticsCalculator.summarize(entry.getValue())))
                .sorted(Comparator.comparingLong((ChampionPerformance c) -> c.statistics().gamesPlayed()).reversed()
                        .thenComparingInt(c -> c.champion().key())).toList();
        return new Player(puuid, sample(data, filter, rows.size()), StatisticsCalculator.summarize(rows), champions,
                StatisticsCalculator.durationBuckets(rows));
    }

    public ChampionStatistics champion(String id, StatisticsFilter filter) {
        Dataset data = dao.load(null, filter);
        ChampionReference champion = champion(data, id);
        List<Observation> all = observations(data);
        List<Observation> rows = all.stream().filter(row -> Objects.equals(row.player().getChampionId(), champion.key()))
                .filter(row -> filter.role() == null || filter.role().equals(row.player().getTeamPosition())).toList();
        long picked = rows.stream().map(row -> row.game().matchId()).distinct().count();
        Set<String> banGames = data.games().stream().filter(StatisticsDAO.Game::bansAvailable)
                .map(StatisticsDAO.Game::matchId).collect(Collectors.toSet());
        long banned = data.bans().stream().filter(b -> banGames.contains(b.getMatchId()) && Objects.equals(b.getChampionId(), champion.key()))
                .map(b -> b.getMatchId()).distinct().count();
        List<Matchup> matchups = matchups(data, all, rows);
        Comparator<Matchup> tieBreak = Comparator.comparingLong(Matchup::gamesPlayed).reversed().thenComparingInt(m -> m.champion().key());
        List<Matchup> strong = matchups.stream().filter(m -> m.winRate() > 50)
                .sorted(Comparator.comparingDouble(Matchup::winRate).reversed().thenComparing(tieBreak)).limit(5).toList();
        List<Matchup> weak = matchups.stream().filter(m -> m.winRate() < 50)
                .sorted(Comparator.comparingDouble(Matchup::winRate).thenComparing(tieBreak)).limit(5).toList();
        return new ChampionStatistics(champion, sample(data, filter, rows.size()), StatisticsCalculator.summarize(rows),
                data.games().size(), picked, StatisticsCalculator.percent(picked, data.games().size()),
                banGames.size(), banned, StatisticsCalculator.percent(banned, banGames.size()), strong, weak,
                StatisticsCalculator.durationBuckets(rows));
    }

    private static List<Observation> observations(Dataset data) {
        record Team(String matchId, Integer teamId) {}
        Map<String, StatisticsDAO.Game> games = data.games().stream().collect(Collectors.toMap(StatisticsDAO.Game::matchId, game -> game));
        Map<Team, List<MatchParticipant>> teams = data.participants().stream()
                .collect(Collectors.groupingBy(p -> new Team(p.getMatchId(), p.getTeamId())));
        Map<Team, Long> totals = new HashMap<>();
        teams.forEach((key, players) -> {
            if (key.teamId() != null && players.stream().allMatch(p -> p.getKills() != null && p.getKills() >= 0))
                totals.put(key, players.stream().mapToLong(MatchParticipant::getKills).sum());
        });
        return data.participants().stream().filter(p -> games.containsKey(p.getMatchId()))
                .map(p -> new Observation(p, games.get(p.getMatchId()), totals.get(new Team(p.getMatchId(), p.getTeamId())))).toList();
    }

    private static List<Matchup> matchups(Dataset data, List<Observation> all, List<Observation> selected) {
        Set<String> positions = Set.of("TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY");
        Map<String, List<Observation>> games = all.stream().collect(Collectors.groupingBy(row -> row.game().matchId()));
        Map<Integer, List<Observation>> opponents = new HashMap<>();
        Map<Integer, ChampionReference> references = new HashMap<>();
        for (Observation row : selected) {
            MatchParticipant p = row.player();
            if (p.getTeamPosition() == null || !positions.contains(p.getTeamPosition()) || p.getWin() == null || p.getTeamId() == null) continue;
            List<Observation> samePosition = games.get(row.game().matchId()).stream()
                    .filter(other -> p.getTeamPosition().equals(other.player().getTeamPosition())).toList();
            List<Observation> enemy = samePosition.stream().filter(other -> other.player().getTeamId() != null
                    && !p.getTeamId().equals(other.player().getTeamId())).toList();
            long own = samePosition.stream().filter(other -> p.getTeamId().equals(other.player().getTeamId())).count();
            if (own != 1 || enemy.size() != 1 || enemy.getFirst().player().getChampionId() == null) continue;
            MatchParticipant opponent = enemy.getFirst().player();
            opponents.computeIfAbsent(opponent.getChampionId(), key -> new ArrayList<>()).add(row);
            references.put(opponent.getChampionId(), reference(data, opponent));
        }
        return opponents.entrySet().stream().filter(entry -> entry.getValue().size() >= 20).map(entry -> {
            long wins = entry.getValue().stream().filter(row -> Boolean.TRUE.equals(row.player().getWin())).count();
            return new Matchup(references.get(entry.getKey()), entry.getValue().size(), wins,
                    StatisticsCalculator.percent(wins, entry.getValue().size()));
        }).toList();
    }

    private static Sample sample(Dataset data, StatisticsFilter filter, int participantSamples) {
        return new Sample("LOCAL_ARCHIVE", filter, data.availableGames(), data.games().size(),
                data.availableGames() > data.games().size(), participantSamples < 20);
    }
    private static ChampionReference champion(Dataset data, String id) {
        return data.catalog().values().stream().filter(c -> c.id().equals(id)).findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Champion was not found in the catalog."));
    }
    private static ChampionReference reference(Dataset data, MatchParticipant p) {
        // A champion added in a newer patch may not yet exist in our Data Dragon catalog.
        return data.catalog().getOrDefault(p.getChampionId(), new ChampionReference(null, p.getChampionId(), p.getChampionName()));
    }
}
