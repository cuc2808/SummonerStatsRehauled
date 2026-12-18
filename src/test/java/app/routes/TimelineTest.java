package app.routes;

import app.config.ExceptionHandlers;
import app.daos.*;
import app.entities.*;
import app.mappers.*;
import app.service.TimelineService;
import app.support.*;
import app.exceptions.RiotApiException;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.javalin.Javalin;
import io.javalin.http.HttpStatus;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.*;
import org.testcontainers.postgresql.PostgreSQLContainer;
import java.nio.file.*;
import java.sql.DriverManager;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;

class TimelineTest {
    private static final PostgreSQLContainer database = new PostgreSQLContainer("postgres:16.2");
    private static EntityManagerFactory factory;
    private static MatchRecordDAO matches;
    private static TimelineDAO timelines;
    private Javalin app;
    private final AtomicInteger downloads = new AtomicInteger();

    @BeforeAll static void startDatabase() throws Exception {
        database.start();
        try (var connection=DriverManager.getConnection(database.getJdbcUrl(),database.getUsername(),database.getPassword());
             var sql=connection.createStatement()) {
            sql.execute(Files.readString(Path.of("deployment/migrate-match-archive.sql")));
            String migration=Files.readString(Path.of("deployment/migrate-match-timeline.sql"));
            sql.execute(migration); sql.execute(migration);
        }
        factory=new Configuration().addAnnotatedClass(MatchRecord.class).addAnnotatedClass(MatchParticipant.class).addAnnotatedClass(MatchBan.class)
                .setProperty("hibernate.connection.url",database.getJdbcUrl()).setProperty("hibernate.connection.username",database.getUsername())
                .setProperty("hibernate.connection.password",database.getPassword()).setProperty("hibernate.hbm2ddl.auto","validate").buildSessionFactory();
        matches=new MatchRecordDAO(() -> factory); timelines=new TimelineDAO(() -> factory);
    }
    @AfterEach void stop() { if (app!=null) app.stop(); }
    @AfterAll static void close() { if (factory!=null) factory.close(); database.stop(); }

    @Test void computesCurvesKillsAndFirstBloodWithoutInventingMissingMeasurements() {
        var raw=TimelineFixture.timeline("EUN1_1");
        ((ObjectNode)raw.path("info").path("frames").get(2).path("participantFrames").path("1")).remove("totalGold");
        var result=new TimelineMapper().map("EUN1_1",MatchFixture.match("EUN1_1"),raw);
        assertEquals(200L,result.points().get(1).goldDifference());
        assertEquals(50L,result.points().get(1).xpDifference());
        assertNull(result.points().get(2).goldDifference());
        assertEquals(100L,result.points().get(2).xpDifference());
        assertEquals(1,result.points().get(1).blueKills()); assertEquals(0,result.points().get(1).redKills());
        assertEquals(30000,result.firstBlood().timestamp());
        assertEquals(2,result.events().stream().filter(e -> e.type().equals("ITEM_PURCHASED")).count());
        assertTrue(result.events().stream().anyMatch(e -> e.type().equals("ITEM_UNDO") && e.beforeId()==1001));
        assertEquals(1,result.events().stream().filter(e -> e.type().equals("SKILL_LEVEL_UP")).findFirst().orElseThrow().skillSlot());
        assertThrows(RiotApiException.class,() -> new TimelineMapper().map("EUN1_2",MatchFixture.match("EUN1_2"),raw));
    }

    @Test void publicEndpointIsLazyPersistentAndPreservesRetryAfterWithoutCachingErrors() {
        matches.save(MatchDocument.from("EUN1_22",MatchFixture.match("EUN1_22")));
        matches.save(MatchDocument.from("EUN1_429",MatchFixture.match("EUN1_429")));
        var service=new TimelineService(timelines,matches,(region,id) -> {
            downloads.incrementAndGet();
            if (id.endsWith("_429")) throw new RiotApiException(HttpStatus.TOO_MANY_REQUESTS,"Wait",12L);
            assertEquals("europe",region);
            return TimelineFixture.timeline(id);
        });
        app=Javalin.create(c -> c.router.apiBuilder(new TimelineRoutes(service).getRoutes()));
        ExceptionHandlers.register(app);
        var security=new app.security.SecurityController(null,"timeline-test",3600000,"test-only-secret-key-at-least-32-bytes");
        app.beforeMatched(security::authenticate); app.beforeMatched(security::authorize);
        app.get("/private-control",ctx -> ctx.result("private"),SecurityRoutes.Role.USER); app.start(0);
        assertEquals(0,downloads.get());
        for (int i=0;i<2;i++) given().port(app.port()).queryParam("region","eun1").get("/match/EUN1_22/timeline")
                .then().statusCode(200).body("points.size()",equalTo(3)).body("points[1].goldDifference",equalTo(200))
                .body("firstBlood.actorId",equalTo(1));
        assertEquals(1,downloads.get());
        assertTrue(timelines.find("EUN1_22").contains("preserved"));
        for (int i=0;i<2;i++) given().port(app.port()).queryParam("region","europe").get("/match/EUN1_429/timeline")
                .then().statusCode(429).header("Retry-After","12");
        assertNull(timelines.find("EUN1_429")); assertEquals(3,downloads.get());
        given().port(app.port()).queryParam("region","asia").get("/match/EUN1_22/timeline").then().statusCode(400);
        given().port(app.port()).queryParam("region","europe").get("/match/EUN1_999/timeline").then().statusCode(404);
        given().port(app.port()).get("/private-control").then().statusCode(401);
        assertEquals(3,downloads.get());
    }

    @Test void arenaDoesNotDownloadOrPresentMisleadingBlueRedTimeline() {
        matches.save(MatchDocument.from("EUW1_18", MatchFixture.arena("EUW1_18")));
        var service = new TimelineService(timelines, matches, (region, id) -> { fail("Arena timeline must not be downloaded"); return null; });
        var error = assertThrows(app.exceptions.ApiException.class, () -> service.get("euw1", "EUW1_18"));
        assertTrue(error.getMessage().contains("Arena"));
        assertNull(timelines.find("EUW1_18"));
    }

    @Test void overlappingMissesDownloadOnceAndMalformedDataDoesNotPolluteArchive() throws Exception {
        matches.save(MatchDocument.from("EUN1_33",MatchFixture.match("EUN1_33")));
        var entered=new CountDownLatch(1);
        var release=new CountDownLatch(1);
        var service=new TimelineService(timelines,matches,(region,id) -> {
            downloads.incrementAndGet(); entered.countDown();
            try { assertTrue(release.await(5,TimeUnit.SECONDS)); } catch (InterruptedException e) { throw new RuntimeException(e); }
            return TimelineFixture.timeline(id);
        });
        try (var executor=Executors.newFixedThreadPool(2)) {
            var first=executor.submit(() -> service.get("eun1","EUN1_33"));
            assertTrue(entered.await(5,TimeUnit.SECONDS));
            var second=executor.submit(() -> service.get("eun1","EUN1_33"));
            release.countDown();
            assertEquals(first.get(5,TimeUnit.SECONDS),second.get(5,TimeUnit.SECONDS));
        }
        assertEquals(1,downloads.get());
        matches.save(MatchDocument.from("EUN1_44",MatchFixture.match("EUN1_44")));
        var broken=new TimelineService(timelines,matches,(region,id) -> TimelineFixture.timeline("EUW1_44"));
        assertThrows(RiotApiException.class,() -> broken.get("eun1","EUN1_44"));
        assertNull(timelines.find("EUN1_44"));
    }
}
