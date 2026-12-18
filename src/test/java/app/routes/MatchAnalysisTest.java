package app.routes;

import app.config.ExceptionHandlers;
import app.daos.*;
import app.entities.*;
import app.mappers.MatchAnalysisMapper;
import app.mappers.MatchDocument;
import app.service.MatchAnalysisService;
import app.support.MatchFixture;
import app.exceptions.RiotApiException;
import io.javalin.Javalin;
import io.javalin.http.HttpStatus;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.*;
import org.testcontainers.postgresql.PostgreSQLContainer;
import java.util.concurrent.atomic.AtomicInteger;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;

class MatchAnalysisTest {
    private static final PostgreSQLContainer database = new PostgreSQLContainer("postgres:16.2");
    private static EntityManagerFactory factory;
    private Javalin app;
    private final AtomicInteger imports = new AtomicInteger();
    private MatchRecordDAO archive;
    private MatchAnalysisService service;

    @BeforeAll static void startDatabase() {
        database.start();
        factory = new Configuration().addAnnotatedClass(MatchRecord.class).addAnnotatedClass(MatchParticipant.class)
                .addAnnotatedClass(MatchBan.class).addAnnotatedClass(Champion.class)
                .setProperty("hibernate.connection.url", database.getJdbcUrl())
                .setProperty("hibernate.connection.username", database.getUsername()).setProperty("hibernate.connection.password", database.getPassword())
                .setProperty("hibernate.hbm2ddl.auto", "create-drop").buildSessionFactory();
        try (var em = factory.createEntityManager()) {
            em.getTransaction().begin(); em.persist(new Champion("Ahri", 103, "Ahri", "Fox")); em.persist(new Champion("Garen", 86, "Garen", "Might")); em.getTransaction().commit();
        }
    }
    @BeforeEach void start() {
        try (var em = factory.createEntityManager()) {
            em.getTransaction().begin();
            for (String entity : new String[]{"MatchBan", "MatchParticipant", "MatchRecord"}) em.createQuery("DELETE FROM " + entity).executeUpdate();
            em.getTransaction().commit();
        }
        archive = new MatchRecordDAO(() -> factory);
        service = new MatchAnalysisService(archive, new MatchHistoryDAO(() -> factory), () -> new ChampionDAO(factory).getReferences(), (region, id) -> {
            imports.incrementAndGet();
            if (id.endsWith("_429")) throw new RiotApiException(HttpStatus.TOO_MANY_REQUESTS, "Wait", 12L);
            archive.save(MatchDocument.from(id, MatchFixture.match(id)));
        });
        app = Javalin.create(config -> config.router.apiBuilder(new MatchAnalysisRoutes(service).getRoutes()));
        ExceptionHandlers.register(app);
        var security = new app.security.SecurityController(null, "match-test", 3600000, "test-only-secret-key-at-least-32-bytes");
        app.beforeMatched(security::authenticate); app.beforeMatched(security::authorize);
        app.get("/private-control", ctx -> ctx.result("private"), SecurityRoutes.Role.USER); app.start(0);
    }
    @AfterEach void stop() { if (app != null) app.stop(); }
    @AfterAll static void stopDatabase() { if (factory != null) factory.close(); database.stop(); }

    @Test void detailsArePublicDerivedInBackendAndReuseTheArchive() {
        for (int i = 0; i < 2; i++) given().port(app.port()).queryParam("region", "eun1").get("/match/EUN1_123/details").then().statusCode(200)
                .body("participants.size()", equalTo(10)).body("participants[0].championId", equalTo("Ahri"))
                .body("participants[0].cs", equalTo(200)).body("participants[0].kda", equalTo(7.5f))
                .body("teams[0].kills", equalTo(35)).body("teams[0].objectives.dragon", equalTo(3));
        assertEquals(1, imports.get());
        given().port(app.port()).get("/private-control").then().statusCode(401);
        given().port(app.port()).queryParam("region", "asia").get("/match/EUN1_123/details").then().statusCode(400);
        given().port(app.port()).queryParam("region", "europe").get("/match/EUN1_429/details").then().statusCode(429).header("Retry-After", "12");
    }

    @Test void historyIsReadOnlyPaginatedAndDoesNotDuplicateRediscoveredMatches() {
        for (String id : new String[]{"EUN1_1", "EUN1_1", "EUN1_2"}) archive.save(MatchDocument.from(id, MatchFixture.match(id)));
        given().port(app.port()).queryParam("limit", 1).get("/account/player-1/matches").then().statusCode(200)
                .body("matches.size()", equalTo(1)).body("matches[0].matchId", equalTo("EUN1_2")).body("hasMore", equalTo(true))
                .body("matches[0].player.items.size()", equalTo(7)).body("matches[0].participants", nullValue());
        given().port(app.port()).queryParam("limit", 1).queryParam("offset", 1).get("/account/player-1/matches").then().statusCode(200)
                .body("matches[0].matchId", equalTo("EUN1_1")).body("hasMore", equalTo(false));
        given().port(app.port()).get("/account/unknown-player/matches").then().statusCode(200).body("matches", empty());
        given().port(app.port()).queryParam("offset", -1).get("/account/player-1/matches").then().statusCode(400);
        given().port(app.port()).queryParam("limit", 21).get("/account/player-1/matches").then().statusCode(400);
        given().port(app.port()).queryParam("limit", "bad").get("/account/player-1/matches").then().statusCode(400);
        given().port(app.port()).queryParam("rank", "GOLD").get("/account/player-1/matches").then().statusCode(400);
        assertEquals(0, imports.get());
    }

    @Test void historyFiltersBeforePaginationAndSortsStablyAcrossTheArchive() {
        for (String id : new String[]{"EUN1_10","EUN1_11","EUW1_12"}) {
            var raw = MatchFixture.match(id);
            var info = (com.fasterxml.jackson.databind.node.ObjectNode) raw.path("info");
            info.put("gameCreation",1700000000000L + (id.endsWith("10")?0:id.endsWith("11")?1:2));
            info.put("queueId",id.endsWith("11")?450:420);
            ((com.fasterxml.jackson.databind.node.ObjectNode) info.path("participants").get(0)).put("kills",id.endsWith("11")?30:7);
            archive.save(MatchDocument.from(id,raw));
        }
        given().port(app.port()).queryParam("sort","oldest").queryParam("limit",1).queryParam("offset",1)
                .get("/account/player-1/matches").then().statusCode(200).body("matches[0].matchId",equalTo("EUN1_11"));
        given().port(app.port()).queryParam("sort","kills").get("/account/player-1/matches").then().statusCode(200)
                .body("matches[0].matchId",equalTo("EUN1_11"));
        given().port(app.port()).queryParam("queueId",420).queryParam("region","euw1").queryParam("patch","16.24")
                .queryParam("role","middle").queryParam("champion","Ahri").get("/account/player-1/matches").then().statusCode(200)
                .body("matches.size()",equalTo(1)).body("matches[0].matchId",equalTo("EUW1_12"));
        given().port(app.port()).queryParam("from","2023-11-14T22:13:20.001Z").queryParam("to","2023-11-14T22:13:20.002Z")
                .get("/account/player-1/matches").then().statusCode(200).body("matches.size()",equalTo(1)).body("matches[0].matchId",equalTo("EUN1_11"));
        given().port(app.port()).queryParam("sort","injection").get("/account/player-1/matches").then().statusCode(400);
        assertEquals(0,imports.get());
    }

    @Test void arenaDetailsIncludeEverySubteamAndUseActualTeammatesForParticipation() {
        archive.save(MatchDocument.from("EUW1_18", MatchFixture.arena("EUW1_18")));
        given().port(app.port()).queryParam("region", "euw1").get("/match/EUW1_18/details").then().statusCode(200)
                .body("participants.size()", equalTo(18)).body("teams.size()", equalTo(6))
                .body("teams.teamId", contains(1, 2, 3, 4, 5, 6)).body("teams.placement", contains(1, 2, 3, 4, 5, 6))
                .body("teams[0].kills", equalTo(21)).body("teams[0].objectives.size()", equalTo(0))
                .body("participants[0].killParticipation", allOf(greaterThan(71.42f), lessThan(71.44f)));
        assertEquals(0, imports.get());
    }

    @Test void unknownMeasurementsStayNullAndRunesAreRetained() {
        var raw = MatchFixture.match("EUN1_1");
        var player = (com.fasterxml.jackson.databind.node.ObjectNode) raw.path("info").path("participants").get(0);
        player.remove("deaths"); player.remove("goldEarned");
        ((com.fasterxml.jackson.databind.node.ObjectNode) player.path("perks").path("styles").get(0))
                .putArray("selections").addObject().put("perk", 8005);
        var match = new MatchAnalysisMapper().map(raw, new ChampionDAO(factory).getReferences());
        assertNull(match.participants().getFirst().kda()); assertNull(match.participants().getFirst().goldPerMinute());
        assertNull(match.teams().getFirst().gold()); assertEquals(java.util.List.of(8005), match.participants().getFirst().runes());
    }
}
