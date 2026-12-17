package app.controllers;

import app.client.DataDragonClient;
import app.daos.ChampionDAO;
import app.daos.ChampionSkinDAO;
import app.dtos.championdtos.ChampionDTO;
import app.dtos.championdtos.SkinDTO;
import app.entities.Champion;
import app.entities.ChampionSkin;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ChampionCatalogTest {
    private static final PostgreSQLContainer database = new PostgreSQLContainer("postgres:16.2");
    private static EntityManagerFactory factory;

    @BeforeAll
    static void setUp() {
        database.start();
        factory = new Configuration()
                .addAnnotatedClass(Champion.class)
                .addAnnotatedClass(ChampionSkin.class)
                .setProperty("hibernate.connection.url", database.getJdbcUrl())
                .setProperty("hibernate.connection.username", database.getUsername())
                .setProperty("hibernate.connection.password", database.getPassword())
                .setProperty("hibernate.hbm2ddl.auto", "create-drop")
                .buildSessionFactory();
    }

    @AfterAll
    static void tearDown() {
        if (factory != null) factory.close();
        database.stop();
    }

    @Test
    void importsAndReimportsTheCatalogAndRetainsItWhenDownloadsFail() {
        StubDragon dragon = new StubDragon();
        ChampionController controller = new ChampionController(factory, dragon);
        ChampionSkinDAO skins = new ChampionSkinDAO(factory);
        assertEquals(2, controller.updateChampions().size());
        assertEquals(2, skins.getByChampionId("Ahri").size());
        assertEquals("Ahri", skins.getById("103000").getName());
        assertEquals("Foxfire Ahri", skins.getById("103001").getName());
        assertNull(skins.getById("103002")); // Chromas are not separate splash-art choices.
        assertEquals(2, controller.updateChampions().size());
        assertEquals(2, skins.getByChampionId("Ahri").size());

        dragon.fail = true;
        assertThrows(IllegalStateException.class, controller::updateChampions);
        assertEquals(2, new ChampionDAO(factory).get().size());
        assertEquals(2, skins.getByChampionId("Ahri").size());
        assertNotNull(skins.getById("1000"));
    }

    private static class StubDragon extends DataDragonClient {
        boolean fail;
        @Override public String getLatestVersion() { return "99.1.1"; }
        @Override public List<String> getChampionIds(String version) {
            assertEquals("99.1.1", version);
            return List.of("Ahri", "Annie");
        }
        @Override public ChampionDTO getChampion(String version, String id) {
            assertEquals("99.1.1", version);
            if (fail && id.equals("Annie")) throw new IllegalStateException("Test download failed");
            ChampionDTO dto = new ChampionDTO();
            dto.setId(id);
            dto.setName(id);
            dto.setKey(id.equals("Ahri") ? 103 : 1);
            dto.setTitle("Test title");
            dto.setSkins(id.equals("Ahri") ? List.of(
                    new SkinDTO("103000", 0, "default", null),
                    new SkinDTO("103001", 1, "Foxfire Ahri", null),
                    new SkinDTO("103002", 2, "Chroma", 1))
                    : List.of(new SkinDTO("1000", 0, "default", null)));
            return dto;
        }
    }
}
