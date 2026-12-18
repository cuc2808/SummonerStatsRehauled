package app.daos;

import app.entities.*;
import app.mappers.MatchDocument;
import app.service.StatisticsFilter;
import app.service.StatisticsService;
import app.support.StatisticsFixture;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.*;
import org.testcontainers.postgresql.PostgreSQLContainer;
import java.nio.file.*;
import java.sql.DriverManager;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

/** Tests selection and aggregation together against PostgreSQL, including real JSONB bans. */
class StatisticsDAOTest {
    private static final PostgreSQLContainer database = new PostgreSQLContainer("postgres:16.2");
    private static EntityManagerFactory factory;
    private final MatchRecordDAO archive = new MatchRecordDAO(() -> factory);
    private final StatisticsDAO dao = new StatisticsDAO(() -> factory);
    private final StatisticsService service = new StatisticsService(dao);

    @BeforeAll static void start() throws Exception {
        database.start();
        try (var connection = DriverManager.getConnection(database.getJdbcUrl(), database.getUsername(), database.getPassword()); var sql = connection.createStatement()) {
            sql.execute(Files.readString(Path.of("deployment/migrate-match-archive.sql")));
        }
        factory = new Configuration().addAnnotatedClass(MatchRecord.class).addAnnotatedClass(MatchParticipant.class)
                .addAnnotatedClass(MatchBan.class).addAnnotatedClass(Champion.class)
                .setProperty("hibernate.connection.url", database.getJdbcUrl())
                .setProperty("hibernate.connection.username", database.getUsername())
                .setProperty("hibernate.connection.password", database.getPassword())
                .setProperty("hibernate.hbm2ddl.auto", "update").buildSessionFactory();
        try (var em = factory.createEntityManager()) {
            em.getTransaction().begin();
            em.persist(new Champion("Ahri", 103, "Ahri", "the Nine-Tailed Fox"));
            em.persist(new Champion("Lux", 99, "Lux", "the Lady of Luminosity"));
            em.persist(new Champion("Garen", 86, "Garen", "the Might of Demacia"));
            em.getTransaction().commit();
        }
    }
    @BeforeEach void clear() throws Exception {
        try (var connection = DriverManager.getConnection(database.getJdbcUrl(), database.getUsername(), database.getPassword()); var sql = connection.createStatement()) {
            sql.execute("DELETE FROM match_ban; DELETE FROM match_participant; DELETE FROM match_record");
        }
    }
    @AfterAll static void stop() { if (factory != null) factory.close(); database.stop(); }

    @Test void playerRatesComeFromArchivedGamesAndReportTheirMetricSamples() {
        save(first()); save(second());
        var third = game("EUN1_3", 2400, 3);
        var player = StatisticsFixture.player(third, 0);
        player.put("championId", 86).put("championName", "Garen");
        player.remove(List.of("kills", "assists", "deaths", "totalMinionsKilled", "neutralMinionsKilled", "goldEarned", "totalDamageDealtToChampions", "win"));
        save(third);
        var result = service.player("player-1", filter(Map.of(), false));
        var stats = result.statistics();
        assertEquals(3, stats.gamesPlayed()); assertEquals(50, stats.winRate(), 0.00001);
        assertEquals(6.5, stats.averageKda(), 0.00001); assertEquals(7.5, stats.csPerMinute(), 0.00001);
        assertEquals(500, stats.goldPerMinute(), 0.00001); assertEquals(900, stats.damagePerMinute(), 0.00001);
        assertEquals(40, stats.killParticipation(), 0.00001); assertEquals(2, stats.metricSamples().averageKda());
        assertEquals(3, result.sample().gamesUsed()); assertTrue(result.sample().lowSample());
        assertEquals("Ahri", result.champions().getFirst().champion().id());
        assertEquals(2, result.champions().getFirst().statistics().gamesPlayed());
        assertNull(result.winrateByDuration().getLast().winRate());
        assertEquals(1, result.winrateByDuration().getLast().gamesPlayed());
    }

    @Test void filtersCombineBeforeLatestNSelectionAndUseStableOrdering() {
        save(first()); save(second());
        var newer = game("EUN1_3", 1800, 3);
        StatisticsFixture.player(newer, 0).put("championId", 86).put("championName", "Garen");
        save(newer);
        var last = service.player("player-1", filter(Map.of("limit", "1"), false));
        assertEquals("Garen", last.champions().getFirst().champion().id());
        assertEquals(3, last.sample().availableGames()); assertTrue(last.sample().truncated());
        var combined = service.player("player-1", filter(Map.of("champion", "Ahri", "role", "middle", "region", "eun1",
                "patch", "16.24", "gameMode", "CLASSIC", "limit", "1",
                "from", "2025-12-01T00:00:00Z", "to", "2025-12-02T00:00:00Z"), false));
        assertEquals(1, combined.statistics().gamesPlayed()); assertEquals(100, combined.statistics().winRate());
        assertFalse(combined.sample().truncated());
        assertEquals(0, service.player("player-1", filter(Map.of("role", "TOP"), false)).statistics().gamesPlayed());
    }

    @Test void dateBoundsAreInclusiveExclusiveAndTiesHaveDeterministicMatchIds() {
        var a = game("EUN1_1", 600, 0); var b = game("EUN1_2", 600, 1); var c = game("EUN1_3", 600, 1);
        save(a); save(b); save(c);
        var filter = filter(Map.of("from", "2025-12-01T00:00:00Z", "to", "2025-12-02T00:00:00Z"), false);
        assertEquals(List.of("EUN1_1"), dao.load("player-1", filter).games().stream().map(StatisticsDAO.Game::matchId).toList());
        assertEquals("EUN1_3", dao.load("player-1", filter(Map.of("limit", "1"), false)).games().getFirst().matchId());
    }

    @Test void remakesAbortedGamesAndOtherQueuesDoNotPolluteDefaultStatistics() {
        save(first());
        save(game("EUN1_2", 300, 2));
        var remake = game("EUN1_3", 700, 3); StatisticsFixture.player(remake, 9).put("gameEndedInEarlySurrender", true); save(remake);
        var aborted = game("EUN1_4", 700, 4); aborted.withObject("info").put("endOfGameResult", "Abort"); save(aborted);
        var aram = game("EUN1_5", 700, 5); aram.withObject("info").put("queueId", 450).put("gameMode", "ARAM"); save(aram);
        assertEquals(1, service.player("player-1", filter(Map.of(), false)).statistics().gamesPlayed());
        assertEquals(1, service.player("player-1", filter(Map.of("queueId", "450", "gameMode", "ARAM"), false)).statistics().gamesPlayed());
    }

    @Test void globalChampionDenominatorsIncludeGamesWithoutThatChampionAndExcludeUnknownBans() {
        var picked = first(); save(picked); save(picked); // Rediscovery must not change any denominator.
        var banned = game("EUN1_2", 1800, 2);
        StatisticsFixture.player(banned, 0).put("championId", 86).put("championName", "Garen");
        ((ObjectNode)banned.path("info").path("teams").get(0).path("bans").get(0)).put("championId", 103);
        ((ObjectNode)banned.path("info").path("teams").get(1).path("bans").get(0)).put("championId", 103);
        save(banned);
        var missingBans = game("EUN1_3", 1800, 3);
        StatisticsFixture.player(missingBans, 0).put("championId", 86).put("championName", "Garen");
        ((ObjectNode)missingBans.path("info").path("teams").get(1)).remove("bans"); save(missingBans);
        var result = service.champion("Ahri", filter(Map.of("role", "MIDDLE"), true));
        assertEquals(3, result.totalRelevantGames()); assertEquals(1, result.pickedGames());
        assertEquals(100.0 / 3, result.pickRate(), 0.00001);
        assertEquals(2, result.gamesWithBans()); assertEquals(1, result.bannedGames()); assertEquals(50, result.banRate());
        assertEquals(1, result.statistics().gamesPlayed());
        assertTrue(result.strongAgainst().isEmpty()); assertTrue(result.weakAgainst().isEmpty());
        var limited = service.champion("Ahri", filter(Map.of("limit", "1"), true));
        assertEquals(3, limited.sample().availableGames()); assertTrue(limited.sample().truncated());
        assertEquals(1, limited.totalRelevantGames()); assertEquals(0, limited.pickedGames());
        assertEquals(0, limited.pickRate()); assertNull(limited.statistics().winRate());
    }

    @Test void bansAreUnknownWhenAbsentAndExplicitNoBanStillCountsAsKnown() {
        var absent = first();
        for (var team : absent.path("info").path("teams")) ((ObjectNode)team).remove("bans");
        save(absent);
        var result = service.champion("Ahri", filter(Map.of(), true));
        assertNull(result.banRate()); assertEquals(0, result.gamesWithBans());
        var noBan = game("EUN1_2", 1800, 2);
        for (var team : noBan.path("info").path("teams")) for (var ban : team.path("bans")) ((ObjectNode)ban).put("championId", -1);
        save(noBan);
        var known = service.champion("Ahri", filter(Map.of(), true));
        assertEquals(1, known.gamesWithBans()); assertEquals(0, known.banRate());
    }

    @Test void killParticipationIsUnknownIfEvenOneTeammatesKillsAreMissing() {
        var json = first(); StatisticsFixture.player(json, 1).remove("kills"); save(json);
        var stats = service.player("player-1", filter(Map.of(), false)).statistics();
        assertNull(stats.killParticipation()); assertEquals(0, stats.metricSamples().killParticipation());
        assertEquals(10, stats.averageKda());
    }

    @Test void championRoleFilteringDoesNotChangeTheTotalGamesToOnlyPickedGames() {
        var offRole = first(); StatisticsFixture.player(offRole, 0).put("teamPosition", "TOP"); save(offRole);
        var middle = game("EUN1_2", 1800, 1); save(middle);
        var result = service.champion("Ahri", filter(Map.of("role", "MIDDLE"), true));
        assertEquals(2, result.totalRelevantGames()); assertEquals(1, result.pickedGames());
        assertEquals(50, result.pickRate()); assertEquals(1, result.statistics().gamesPlayed());
    }

    @Test void emptyArchiveAndUnknownPlayersReturnHonestEmptySamples() {
        var player = service.player("unknown-player", filter(Map.of(), false));
        assertEquals(0, player.statistics().gamesPlayed()); assertNull(player.statistics().winRate());
        assertEquals(0, player.sample().availableGames()); assertTrue(player.champions().isEmpty());
        var champion = service.champion("Ahri", filter(Map.of(), true));
        assertNull(champion.pickRate()); assertNull(champion.banRate());
        assertThrows(app.exceptions.ApiException.class, () -> service.champion("Unknown", filter(Map.of(), true)));
        assertThrows(app.exceptions.ApiException.class, () -> service.player("player-1", filter(Map.of("champion", "Unknown"), false)));
    }

    private ObjectNode first() { return game("EUN1_1", 600, 0); }
    private ObjectNode second() {
        var json = game("EUW1_2", 1200, 1);
        StatisticsFixture.player(json, 0).put("kills", 2).put("deaths", 2).put("assists", 4).put("goldEarned", 8000).put("win", false);
        StatisticsFixture.player(json, 1).put("kills", 18);
        return json;
    }
    private ObjectNode game(String id, long seconds, long day) { return StatisticsFixture.match(id, seconds, StatisticsFixture.BASE + day * 86400000L); }
    private void save(ObjectNode raw) { archive.save(MatchDocument.from(raw.path("metadata").path("matchId").asText(), raw)); }
    private StatisticsFilter filter(Map<String, String> values, boolean champion) {
        Map<String, List<String>> query = new HashMap<>(); values.forEach((key, value) -> query.put(key, List.of(value)));
        return StatisticsFilter.parse(query, champion);
    }
}
