package app.routes;

import app.config.ExceptionHandlers;
import app.controllers.MatchController;
import app.exceptions.RiotApiException;
import app.support.MatchFixture;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.javalin.Javalin;
import io.javalin.http.HttpStatus;
import org.junit.jupiter.api.*;
import java.util.concurrent.atomic.AtomicInteger;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;

class MatchRoutesTest {
    private Javalin app;
    private final AtomicInteger downloads = new AtomicInteger();

    @BeforeEach void start() {
        var routes = new MatchRoutes(new MatchController((region, id) -> {
            downloads.incrementAndGet();
            if (id.endsWith("_429")) throw new RiotApiException(HttpStatus.TOO_MANY_REQUESTS, "Wait", 30L);
            if (id.endsWith("_404")) throw new RiotApiException(HttpStatus.NOT_FOUND, "Not found");
            try { return new ObjectMapper().treeToValue(MatchFixture.match(id), app.dtos.matchdtos.MatchDTO.class); }
            catch (Exception e) { throw new AssertionError(e); }
        }));
        app = Javalin.create(config -> config.router.apiBuilder(routes.getAccountRoutes()));
        // These public routes pass through the same authentication hooks as production.
        // They do not use the user DAO, so no application database is needed here.
        var security = new app.security.SecurityController(null, "match-test", 3600000,
                "test-only-secret-key-at-least-32-bytes");
        ExceptionHandlers.register(app);
        app.beforeMatched(security::authenticate);
        app.beforeMatched(security::authorize);
        app.get("/private-control", ctx -> ctx.result("private"), SecurityRoutes.Role.USER);
        app.start(0);
    }
    @AfterEach void stop() { if (app != null) app.stop(); }

    @Test void getAndLegacyPostRemainPublicAndReturnObjectivesAndRunes() {
        given().port(app.port()).queryParam("region", "eun1").get("/match/EUN1_123")
                .then().statusCode(200).body("metadata.matchId", equalTo("EUN1_123"))
                .body("info.participants.size()", equalTo(10))
                .body("info.teams[0].objectives.dragon.kills", equalTo(3))
                .body("info.participants[0].perks.styles[0].style", equalTo(8000));
        given().port(app.port()).contentType("application/json").body("{\"matchId\":\"EUN1_123\",\"region\":\"eun1\"}")
                .post("/match/find").then().statusCode(200).body("metadata.matchId", equalTo("EUN1_123"));
        given().port(app.port()).contentType("application/json")
                .body("{\"matchId\":\"EUN1_123\",\"region\":\"eun1\",\"puuid\":\"player-1\",\"kills\":7,\"gameDuration\":1800}")
                .post("/match/find").then().statusCode(200).body("metadata.matchId", equalTo("EUN1_123"));
    }

    @Test void malformedAndInvalidRequestsReturn400() {
        for (String body : new String[]{"{", "null", "[]", "{}", "{\"matchId\":\"EUN1_123\",\"region\":\"kr\"}"}) {
            given().port(app.port()).contentType("application/json").body(body).post("/match/find").then().statusCode(400);
        }
        given().port(app.port()).get("/match/EUN1_123").then().statusCode(400);
        given().port(app.port()).queryParam("region", "europe").get("/match/not-a-match").then().statusCode(400);
        org.junit.jupiter.api.Assertions.assertEquals(0, downloads.get());
    }

    @Test void upstreamErrorsKeepTheirStatusAndRetryAfter() {
        given().port(app.port()).queryParam("region", "europe").get("/match/EUN1_429")
                .then().statusCode(429).header("Retry-After", "30").body("message", equalTo("Wait"));
        given().port(app.port()).queryParam("region", "europe").get("/match/EUN1_404")
                .then().statusCode(404).body("message", equalTo("Not found"));
    }

    @Test void publicMatchRoutesDoNotWeakenAccessToPrivateEndpoints() {
        given().port(app.port()).get("/private-control").then().statusCode(401);
        given().port(app.port()).header("Authorization", "Bearer invalid")
                .queryParam("region", "europe").get("/match/EUN1_123").then().statusCode(200);
    }
}
