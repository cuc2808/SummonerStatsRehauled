package app.controllers;

import app.client.DataDragonClient;
import app.config.ExceptionHandlers;
import app.routes.ChampionRoutes;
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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.util.List;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.javalin.Javalin;

import static org.junit.jupiter.api.Assertions.*;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;

class ChampionCatalogTest {
    private static final PostgreSQLContainer database = new PostgreSQLContainer("postgres:16.2");
    private static EntityManagerFactory factory;
    private static Javalin api;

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
        api = Javalin.create(config -> config.router.apiBuilder(
                new ChampionRoutes(new ChampionController(factory, new DataDragonClient() {
                    @Override public String getLatestVersion() { throw new AssertionError("API reads must use the database."); }
                    @Override public ChampionDTO getChampion(String version, String id) {
                        throw new AssertionError("API reads must use the database.");
                    }
                })).getChampionRoutes()));
        ExceptionHandlers.register(api);
        api.start(0);
    }

    @BeforeEach
    void clearCatalog() {
        try (var em = factory.createEntityManager()) {
            em.getTransaction().begin();
            em.createQuery("DELETE FROM ChampionSkin").executeUpdate();
            em.createQuery("DELETE FROM Champion").executeUpdate();
            em.getTransaction().commit();
        }
    }

    @AfterAll
    static void tearDown() {
        if (api != null) api.stop();
        if (factory != null) factory.close();
        database.stop();
    }

    @Test
    void abilitiesAreStoredAndReturnedInSlotOrderWithoutExternalRequests() {
        StubDragon dragon = new StubDragon();
        ChampionController controller = new ChampionController(factory, dragon);
        controller.updateChampions();
        given().port(api.port()).get("/champion/Ahri/abilities").then().statusCode(200)
                .body("championId", equalTo("Ahri"))
                .body("abilities.slot", contains("PASSIVE", "Q", "W", "E", "R"))
                .body("abilities[0].id", nullValue())
                .body("abilities[0].name", equalTo("Test passive"))
                .body("abilities[0].image.group", equalTo("passive"))
                .body("abilities[0].cooldown.size()", equalTo(0))
                .body("abilities[1].id", equalTo("AhriQ"))
                .body("abilities[1].name", equalTo("Test spell"))
                .body("abilities[1].image.full", equalTo("AhriQ.png"))
                .body("abilities[1].maxRank", equalTo(5))
                .body("abilities[1].cooldown", contains(7.5f, 7f, 6.5f, 6f, 5.5f))
                .body("abilities[1].cost", contains(0f, 10f, 20f, 30f, 40f))
                .body("abilities[1].range[0]", equalTo(900f))
                .body("abilities[1].description", equalTo("Test description.<br>Second line."))
                .body("abilities[1].tooltip", equalTo("Deals {{ damage }} damage."));
        // Existing detail and summary responses remain compatible.
        given().port(api.port()).get("/champion/Ahri").then().statusCode(200)
                .body("spells.size()", equalTo(4)).body("passive.name", equalTo("Test passive"));
        given().port(api.port()).get("/champion").then().statusCode(200)
                .body("size()", equalTo(2)).body("[0].detailsJson", nullValue());

        dragon.spellName = "Updated spell";
        controller.updateChampions();
        given().port(api.port()).get("/champion/Ahri/abilities").then().statusCode(200)
                .body("abilities[1].name", equalTo("Updated spell"));
    }

    @Test
    void incompleteAbilitiesDoNotReplaceTheExistingCatalog() {
        StubDragon dragon = new StubDragon();
        ChampionController controller = new ChampionController(factory, dragon);
        controller.updateChampions();
        String original = new ChampionDAO(factory).getByID("Ahri").getDetailsJson();
        dragon.spellName = "Must not be published";
        dragon.missingSpell = true;
        assertThrows(app.exceptions.RiotApiException.class, controller::updateChampions);
        assertEquals(original, new ChampionDAO(factory).getByID("Ahri").getDetailsJson());
        assertEquals(2, new ChampionSkinDAO(factory).getByChampionId("Ahri").size());
    }

    @Test
    void missingChampionsAndLegacyCatalogsReturnClearErrors() {
        given().port(api.port()).get("/champion/Unknown/abilities").then().statusCode(404);
        new ChampionDAO(factory).save(new Champion("Legacy", 999, "Legacy", "Old champion"));
        given().port(api.port()).get("/champion/Legacy/abilities").then().statusCode(503)
                .body("message", containsString("Refresh the champion catalog"));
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
        boolean missingSpell;
        String spellName = "Test spell";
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
            var mapper = new ObjectMapper();
            var details = mapper.createObjectNode();
            var passive = details.putObject("passive");
            passive.put("name", "Test passive").put("description", "Test passive description.");
            passive.putObject("image").put("full", id + "Passive.png").put("group", "passive");
            var spells = details.putArray("spells");
            for (String slot : List.of("Q", "W", "E", "R")) {
                if (missingSpell && id.equals("Annie") && slot.equals("R")) continue;
                var spell = spells.addObject();
                spell.put("id", id + slot).put("name", spellName)
                        .put("description", "Test description.<br>Second line.")
                        .put("tooltip", "Deals {{ damage }} damage.").put("maxrank", 5)
                        .put("resource", "{{ cost }} Mana");
                spell.putObject("image").put("full", id + slot + ".png").put("group", "spell");
                spell.set("cooldown", mapper.valueToTree(List.of(7.5, 7, 6.5, 6, 5.5)));
                spell.set("cost", mapper.valueToTree(List.of(0, 10, 20, 30, 40)));
                spell.set("range", mapper.valueToTree(List.of(900, 900, 900, 900, 900)));
            }
            dto.setDetails(details);
            dto.setSkins(id.equals("Ahri") ? List.of(
                    new SkinDTO("103000", 0, "default", null),
                    new SkinDTO("103001", 1, "Foxfire Ahri", null),
                    new SkinDTO("103002", 2, "Chroma", 1))
                    : List.of(new SkinDTO("1000", 0, "default", null)));
            return dto;
        }
    }
}
