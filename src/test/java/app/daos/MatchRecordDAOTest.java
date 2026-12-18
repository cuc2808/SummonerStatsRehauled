package app.daos;

import app.entities.*;
import app.mappers.MatchDocument;
import app.service.MatchService;
import app.support.MatchFixture;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.*;
import org.testcontainers.postgresql.PostgreSQLContainer;
import java.nio.file.*;
import java.sql.DriverManager;
import java.util.ArrayList;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import static org.junit.jupiter.api.Assertions.*;

class MatchRecordDAOTest {
    private static final PostgreSQLContainer database = new PostgreSQLContainer("postgres:16.2");
    private static EntityManagerFactory factory;
    private final MatchRecordDAO dao = new MatchRecordDAO(() -> factory);
    private static final String ID = "EUN1_123456";

    @BeforeAll static void start() throws Exception {
        database.start();
        try (var connection = DriverManager.getConnection(database.getJdbcUrl(), database.getUsername(), database.getPassword());
             var sql = connection.createStatement()) {
            sql.execute("CREATE TABLE legacy_data (value text); INSERT INTO legacy_data VALUES ('preserve me')");
            String migration = Files.readString(Path.of("deployment/migrate-match-archive.sql"));
            sql.execute(migration);
            sql.execute(migration);
        }
        factory = configuration("validate").buildSessionFactory();
    }

    private static Configuration configuration(String mode) {
        return new Configuration().addAnnotatedClass(MatchRecord.class)
                .addAnnotatedClass(MatchParticipant.class).addAnnotatedClass(MatchBan.class)
                .setProperty("hibernate.connection.url", database.getJdbcUrl())
                .setProperty("hibernate.connection.username", database.getUsername())
                .setProperty("hibernate.connection.password", database.getPassword())
                .setProperty("hibernate.hbm2ddl.auto", mode);
    }

    @BeforeEach void clear() throws Exception {
        try (var connection = DriverManager.getConnection(database.getJdbcUrl(), database.getUsername(), database.getPassword());
             var sql = connection.createStatement()) {
            sql.execute("DELETE FROM match_ban; DELETE FROM match_participant; DELETE FROM match_record;");
        }
    }
    @AfterAll static void stop() { if (factory != null) factory.close(); database.stop(); }

    @Test void migrationIsRepeatablePreservesOldDataAndMatchesHibernate() throws Exception {
        dao.save(MatchDocument.from(ID, MatchFixture.match(ID)));
        try (var connection = DriverManager.getConnection(database.getJdbcUrl(), database.getUsername(), database.getPassword());
             var sql = connection.createStatement()) {
            sql.execute(Files.readString(Path.of("deployment/migrate-match-archive.sql")));
            try (var row = sql.executeQuery("SELECT value FROM legacy_data")) {
                assertTrue(row.next()); assertEquals("preserve me", row.getString(1));
            }
            try (var row = sql.executeQuery("SELECT count(*) FROM pg_indexes WHERE indexname IN ('match_record_filter_idx', 'match_participant_player_idx', 'match_participant_champion_idx', 'match_ban_champion_idx')")) {
                assertTrue(row.next()); assertEquals(4, row.getInt(1));
            }
            assertThrows(java.sql.SQLException.class, () -> sql.execute("INSERT INTO match_ban VALUES ('missing',100,1,1)"));
        }
        assertCounts(1, 10, 10);
    }

    @Test void retainsFullJsonAndProjectsNullsWithoutInventingZeros() throws Exception {
        var raw = MatchFixture.match(ID);
        ((com.fasterxml.jackson.databind.node.ObjectNode) raw.path("info").path("participants").get(0)).remove("goldEarned");
        dao.save(MatchDocument.from(ID, raw));
        assertEquals(raw, new ObjectMapper().readTree(dao.findJson(ID)));
        try (var em = factory.createEntityManager()) {
            MatchParticipant row = em.find(MatchParticipant.class, new MatchParticipantId(ID, "player-1"));
            assertNull(row.getGoldEarned()); assertEquals(180, row.getLaneMinions());
            assertEquals(25000, row.getDamageToChampions());
            assertEquals("16.24", em.find(MatchRecord.class, ID).getPatch());
        }
        assertCounts(1, 10, 10);
    }

    @Test void concurrentIndependentWritersStoreEachMatchOnlyOnce() throws Exception {
        try (var executor = Executors.newFixedThreadPool(8)) {
            var work = new ArrayList<Callable<Void>>();
            for (int i = 0; i < 16; i++) work.add(() -> { dao.save(MatchDocument.from(ID, MatchFixture.match(ID))); return null; });
            for (var result : executor.invokeAll(work)) result.get(15, TimeUnit.SECONDS);
        }
        assertCounts(1, 10, 10);
    }

    @Test void failureWhileSavingParticipantRollsBackEntireMatch() {
        var document = MatchDocument.from(ID, MatchFixture.match(ID));
        document.participants().getLast().setChampionName("x".repeat(256));
        assertThrows(RuntimeException.class, () -> dao.save(document));
        assertCounts(0, 0, 0);
        dao.save(MatchDocument.from(ID, MatchFixture.match(ID)));
        assertCounts(1, 10, 10);
    }

    @Test void aNewServiceReusesTheArchiveAfterMemoryCacheIsLost() {
        AtomicInteger downloads = new AtomicInteger();
        var service = new MatchService(dao, (region, id) -> { downloads.incrementAndGet(); return MatchFixture.match(id); });
        assertEquals(ID, service.getMatch("europe", ID).getMetadata().getMatchId());
        var restarted = new MatchService(dao, (region, id) -> { fail("Completed match must be read from PostgreSQL"); return null; });
        var loaded = restarted.getMatch("eun1", ID);
        assertEquals(10, loaded.getInfo().getParticipants().size());
        assertEquals(3, loaded.getInfo().getTeams().getFirst().getObjectives().getDragon().getKills());
        assertNotNull(loaded.getInfo().getParticipants().getFirst().getPerks());
        assertEquals(1, downloads.get());
    }

    @Test void repeatedDiscoveryNeverOverwritesAnAlreadyCompletedMatch() throws Exception {
        var original = MatchFixture.match(ID);
        dao.save(MatchDocument.from(ID, original));
        var changed = MatchFixture.match(ID);
        changed.withObject("info").put("gameDuration", 3600);
        dao.save(MatchDocument.from(ID, changed));
        assertEquals(original, new ObjectMapper().readTree(dao.findJson(ID)));
        assertCounts(1, 10, 10);
    }

    @Test void arenaRetainsRawDataAndProjectsActualSubteamsAfterRestart() throws Exception {
        var raw = MatchFixture.arena(ID);
        var service = new MatchService(dao, (region, id) -> raw);
        assertEquals(18, service.getMatch("eun1", ID).getInfo().getParticipants().size());
        assertEquals(raw, new ObjectMapper().readTree(dao.findJson(ID)));
        assertCounts(1, 18, 0);
        try (var em = factory.createEntityManager()) {
            assertEquals(6L, em.createQuery("SELECT count(distinct p.teamId) FROM MatchParticipant p", Long.class).getSingleResult());
            assertEquals(6, em.find(MatchParticipant.class, new MatchParticipantId(ID, "player-18")).getTeamId());
        }
        assertEquals(18, new MatchService(dao, (region, id) -> { fail("Must reuse archive"); return null; })
                .getMatch("eun1", ID).getInfo().getParticipants().size());
        ((com.fasterxml.jackson.databind.node.ObjectNode) raw.path("info").path("participants").get(0)).remove("playerSubteamId");
        assertThrows(app.exceptions.RiotApiException.class, () -> MatchDocument.from(ID, raw));
        var classic = MatchFixture.match(ID);
        ((com.fasterxml.jackson.databind.node.ObjectNode) classic.path("info").path("participants").get(0)).put("teamId", 300);
        assertThrows(app.exceptions.RiotApiException.class, () -> MatchDocument.from(ID, classic));
    }

    private void assertCounts(long matches, long players, long bans) {
        try (var em = factory.createEntityManager()) {
            assertEquals(matches, em.createQuery("SELECT count(m) FROM MatchRecord m", Long.class).getSingleResult());
            assertEquals(players, em.createQuery("SELECT count(m) FROM MatchParticipant m", Long.class).getSingleResult());
            assertEquals(bans, em.createQuery("SELECT count(m) FROM MatchBan m", Long.class).getSingleResult());
        }
    }
}
