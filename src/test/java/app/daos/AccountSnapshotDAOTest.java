package app.daos;

import app.config.HibernateConfig;
import app.entities.MatchPreview;
import app.entities.Role;
import app.entities.User;
import app.entities.account.AccountEntries;
import app.entities.account.AccountIdentity;
import app.entities.account.AccountState;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.*;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.util.ArrayList;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.*;

class AccountSnapshotDAOTest {
    private static final PostgreSQLContainer database = new PostgreSQLContainer("postgres:16.2");
    private static EntityManagerFactory previous;
    private static EntityManagerFactory factory;
    private final AccountSnapshotDAO dao = new AccountSnapshotDAO();

    @BeforeAll
    static void start() {
        previous = HibernateConfig.emf;
        database.start();
        factory = new Configuration()
                .addAnnotatedClass(AccountIdentity.class).addAnnotatedClass(AccountState.class)
                .addAnnotatedClass(AccountEntries.class).addAnnotatedClass(MatchPreview.class)
                .addAnnotatedClass(User.class).addAnnotatedClass(Role.class)
                .setProperty("hibernate.connection.url", database.getJdbcUrl())
                .setProperty("hibernate.connection.username", database.getUsername())
                .setProperty("hibernate.connection.password", database.getPassword())
                .setProperty("hibernate.hbm2ddl.auto", "create-drop").buildSessionFactory();
        HibernateConfig.emf = factory;
    }

    @BeforeEach
    void clear() {
        try (var em = factory.createEntityManager()) {
            em.getTransaction().begin();
            for (String entity : new String[]{"User", "MatchPreview", "AccountEntries", "AccountState", "AccountIdentity"}) {
                em.createQuery("DELETE FROM " + entity).executeUpdate();
            }
            em.getTransaction().commit();
        }
    }

    @AfterAll
    static void stop() {
        if (factory != null) factory.close();
        HibernateConfig.emf = previous;
        database.stop();
    }

    @Test
    void transferPreservesIdentityAndProfileAndRemovesObsoleteRanks() {
        AccountIdentity original = identity("player", "euw1");
        dao.save(original, state("player", 30), new AccountEntries[]{rank("player")}, Set.of(match("player", "euw1")));
        String stateId = new AccountStateDAO().getByPuuid("player").getId();
        try (var em = factory.createEntityManager()) {
            em.getTransaction().begin();
            User user = new User("profile-owner", "test-password");
            user.setMainAccountPuuid("player");
            user.setDisplayName("Keep my profile");
            em.persist(user);
            em.getTransaction().commit();
        }
        dao.save(identity("other-player", "euw1"), state("other-player", 20),
                new AccountEntries[]{rank("other-player")}, Set.of(match("other-player", "euw1")));

        dao.save(identity("player", "eun1"), state("player", 50), new AccountEntries[0], Set.of(match("player", "eun1")));

        assertEquals(original.getId(), new AccountIdentityDAO().getByPuuid("player").getId());
        assertEquals(stateId, new AccountStateDAO().getByPuuid("player").getId());
        assertEquals(50, new AccountStateDAO().getByPuuid("player").getSummonerLevel());
        var profile = new UserProfileDAO(factory).get("profile-owner");
        assertEquals("player", profile.mainAccountPuuid());
        assertEquals("eun1", profile.mainAccount().region());
        assertEquals("Keep my profile", profile.displayName());
        assertTrue(new AccountEntriesDAO().getByPuuid("player").isEmpty());
        assertEquals(1, new AccountEntriesDAO().getByPuuid("other-player").size());
        assertEquals("eun1", new MatchPreviewDAO().getByPuuid("player").iterator().next().getRegion());
        assertEquals("euw1", new MatchPreviewDAO().getByPuuid("other-player").iterator().next().getRegion());
    }

    @Test
    void failedSaveRollsBackRegionAndKeepsExistingRanksAndHistory() {
        dao.save(identity("player", "euw1"), state("player", 30),
                new AccountEntries[]{rank("player")}, Set.of(match("player", "euw1")));
        MatchPreview invalid = match("player", "eun1");
        invalid.setChampionId("x".repeat(256));
        assertThrows(RuntimeException.class, () -> dao.save(identity("player", "eun1"),
                state("player", 50), new AccountEntries[0], Set.of(invalid)));
        assertEquals("euw1", new AccountIdentityDAO().getByPuuid("player").getRegion());
        assertEquals(30, new AccountStateDAO().getByPuuid("player").getSummonerLevel());
        assertEquals(1, new AccountEntriesDAO().getByPuuid("player").size());
        assertEquals(1, new MatchPreviewDAO().getByPuuid("player").size());
    }

    @Test
    void concurrentImportsOfTheSamePlayerCreateOneAccountAndOneSnapshot() throws Exception {
        try (var executor = Executors.newFixedThreadPool(4)) {
            var tasks = new ArrayList<Callable<Void>>();
            for (int i = 0; i < 8; i++) tasks.add(() -> {
                dao.save(identity("player", "eun1"), state("player", 50),
                        new AccountEntries[]{rank("player")}, Set.of(match("player", "eun1")));
                return null;
            });
            for (var result : executor.invokeAll(tasks)) result.get();
        }
        assertEquals(1, new AccountIdentityDAO().get().size());
        assertEquals(1, new AccountStateDAO().get().size());
        assertEquals(1, new AccountEntriesDAO().getByPuuid("player").size());
        assertEquals(1, new MatchPreviewDAO().getByPuuid("player").size());
    }

    @Test
    void rejectsAnotherPlayersDataWithoutChangingStoredAccount() {
        dao.save(identity("player", "euw1"), state("player", 30), new AccountEntries[0], Set.of());
        assertThrows(IllegalArgumentException.class, () -> dao.save(identity("player", "eun1"),
                state("other-player", 50), new AccountEntries[0], Set.of()));
        assertEquals("euw1", new AccountIdentityDAO().getByPuuid("player").getRegion());
    }

    private AccountIdentity identity(String puuid, String region) {
        return new AccountIdentity(puuid, "TransferredPlayer", "TEST", region);
    }

    private AccountState state(String puuid, long level) { return new AccountState(puuid, 1, level, 1000); }

    private AccountEntries rank(String puuid) {
        return new AccountEntries(puuid, "RANKED_SOLO_5x5", "GOLD", "IV", 10, 4, 2, false, false, false, false);
    }

    private MatchPreview match(String puuid, String region) {
        return new MatchPreview("shared-match", puuid, region, "Ahri", true, 7, 2, 8, 1800, 1000);
    }
}
