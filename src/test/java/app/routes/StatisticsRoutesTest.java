package app.routes;

import app.config.ExceptionHandlers;
import app.controllers.StatisticsController;
import app.daos.StatisticsDAO;
import app.dtos.statistics.StatisticsDTO.ChampionReference;
import app.mappers.MatchDocument;
import app.service.StatisticsFilter;
import app.service.StatisticsService;
import app.support.StatisticsFixture;
import io.javalin.Javalin;
import org.junit.jupiter.api.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;

class StatisticsRoutesTest {
    private Javalin app;
    private final AtomicInteger reads = new AtomicInteger();
    @BeforeEach void start() {
        var raw = StatisticsFixture.match("EUN1_1", 600, StatisticsFixture.BASE);
        var document = MatchDocument.from("EUN1_1", raw);
        var dao = new StatisticsDAO(() -> { throw new AssertionError("Local route test only"); }) {
            @Override public Dataset load(String puuid, StatisticsFilter filter) {
                reads.incrementAndGet();
                boolean empty = "unknown-player".equals(puuid);
                return new Dataset(empty ? List.of() : List.of(new Game("EUN1_1", StatisticsFixture.BASE, 600, true)),
                        empty ? List.of() : document.participants(), empty ? List.of() : document.bans(),
                        Map.of(103, new ChampionReference("Ahri", 103, "Ahri")), empty ? 0 : 1);
            }
        };
        var routes = new StatisticsRoutes(new StatisticsController(new StatisticsService(dao)));
        app = Javalin.create(config -> config.router.apiBuilder(routes.getRoutes()));
        ExceptionHandlers.register(app);
        var security = new app.security.SecurityController(null, "statistics-test", 3600000, "test-only-secret-key-at-least-32-bytes");
        app.beforeMatched(security::authenticate); app.beforeMatched(security::authorize);
        app.get("/private-control", ctx -> ctx.result("private"), SecurityRoutes.Role.USER);
        app.start(0);
    }
    @AfterEach void stop() { if (app != null) app.stop(); }

    @Test void playerAndChampionStatisticsArePublicJsonWithSamplesAndNoGlobalClaim() {
        given().port(app.port()).get("/account/player-1/statistics").then().statusCode(200)
                .body("puuid", equalTo("player-1")).body("statistics.gamesPlayed", equalTo(1))
                .body("statistics.averageKda", equalTo(10f)).body("statistics.killParticipation", equalTo(50f))
                .body("sample.scope", equalTo("LOCAL_ARCHIVE")).body("sample.filters.queueId", equalTo(420))
                .body("sample.lowSample", equalTo(true)).body("champions[0].champion.id", equalTo("Ahri"))
                .body("winrateByDuration.size()", equalTo(6));
        given().port(app.port()).get("/champion/Ahri/statistics").then().statusCode(200)
                .body("totalRelevantGames", equalTo(1)).body("pickedGames", equalTo(1)).body("pickRate", equalTo(100f))
                .body("banRate", equalTo(0f)).body("strongAgainst", empty()).body("weakAgainst", empty());
        given().port(app.port()).get("/private-control").then().statusCode(401);
    }

    @Test void emptyAndUnknownSamplesHaveExplicitNullsAndCatalog404s() {
        String emptyJson = given().port(app.port()).get("/account/unknown-player/statistics").then().statusCode(200)
                .body("statistics.gamesPlayed", equalTo(0)).body("statistics.winRate", nullValue())
                .body("statistics.averageKda", nullValue()).body("champions", empty()).extract().asString();
        // Frontend treats explicit null as unknown, rather than inventing a zero value.
        org.junit.jupiter.api.Assertions.assertTrue(emptyJson.contains("\"winRate\":null"), emptyJson);
        given().port(app.port()).get("/champion/Unknown/statistics").then().statusCode(404);
    }

    @Test void invalidUnsupportedAndRepeatedFiltersReturn400BeforeDatabaseReads() {
        given().port(app.port()).queryParam("rank", "GOLD").get("/account/player-1/statistics").then().statusCode(400);
        given().port(app.port()).queryParam("region", "europe").get("/account/player-1/statistics").then().statusCode(400);
        given().port(app.port()).queryParam("limit", "-1").get("/account/player-1/statistics").then().statusCode(400);
        given().port(app.port()).queryParam("limit", "10", "20").get("/account/player-1/statistics").then().statusCode(400);
        given().port(app.port()).queryParam("queueId", "450").get("/champion/Ahri/statistics").then().statusCode(400);
        org.junit.jupiter.api.Assertions.assertEquals(0, reads.get());
    }
}
