package app.daos;

import app.config.HibernateConfig;
import app.entities.MatchPreview;
import app.entities.MatchPreviewId;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.util.ArrayList;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.*;

class MatchPreviewDAOTest {
    private static final PostgreSQLContainer database = new PostgreSQLContainer("postgres:16.2");
    private static EntityManagerFactory previous;
    private static EntityManagerFactory factory;
    private final MatchPreviewDAO dao = new MatchPreviewDAO();

    @BeforeAll
    static void setUp() {
        previous = HibernateConfig.emf;
        database.start();
        factory = new Configuration()
                .addAnnotatedClass(MatchPreview.class)
                .setProperty("hibernate.connection.url", database.getJdbcUrl())
                .setProperty("hibernate.connection.username", database.getUsername())
                .setProperty("hibernate.connection.password", database.getPassword())
                .setProperty("hibernate.hbm2ddl.auto", "create-drop")
                .buildSessionFactory();
        HibernateConfig.emf = factory;
    }

    @BeforeEach
    void clearTestData() {
        try (var em = factory.createEntityManager()) {
            em.getTransaction().begin();
            em.createQuery("DELETE FROM MatchPreview").executeUpdate();
            em.getTransaction().commit();
        }
    }

    @AfterAll
    static void tearDown() {
        if (factory != null) factory.close();
        HibernateConfig.emf = previous;
        database.stop();
    }

    @Test
    void repeatingASaveUpdatesOnlyThatPlayersMatch() {
        dao.save(preview("player-one", "Ahri", 7));
        dao.save(preview("player-two", "Garen", 2));
        dao.save(preview("player-two", "Garen", 3));

        assertEquals(2, dao.get().size());
        assertEquals(7, dao.getByID(new MatchPreviewId("shared-match", "player-one")).getKills());
        assertEquals("Ahri", dao.getByID(new MatchPreviewId("shared-match", "player-one")).getChampionId());
        assertEquals(3, dao.getByID(new MatchPreviewId("shared-match", "player-two")).getKills());
    }

    @Test
    void overlappingRequestsForANewPlayerMatchDoNotCreateDuplicates() throws Exception {
        try (var executor = Executors.newFixedThreadPool(4)) {
            var tasks = new ArrayList<Callable<Void>>();
            for (int i = 0; i < 8; i++) {
                tasks.add(() -> {
                    dao.save(preview("player-one", "Ahri", 7));
                    return null;
                });
            }
            for (var result : executor.invokeAll(tasks)) result.get();
        }
        assertEquals(1, dao.get().size());
        assertEquals(7, dao.getByID(new MatchPreviewId("shared-match", "player-one")).getKills());
    }

    @Test
    void deletingOnePlayersHistoryPreservesOtherPlayersInTheSameMatch() {
        dao.save(preview("player-one", "Ahri", 7));
        dao.save(preview("player-two", "Garen", 2));
        dao.deleteByPuuid("player-two");
        assertEquals(1, dao.get().size());
        assertNotNull(dao.getByID(new MatchPreviewId("shared-match", "player-one")));
    }

    private MatchPreview preview(String puuid, String champion, int kills) {
        return new MatchPreview("shared-match", puuid, "eun1", champion, true, kills, 2, 8, 1800, 1000);
    }
}
