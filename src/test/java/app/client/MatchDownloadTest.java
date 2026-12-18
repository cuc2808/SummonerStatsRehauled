package app.client;

import app.daos.MatchRecordDAO;
import app.exceptions.RiotApiException;
import app.mappers.MatchDocument;
import app.service.MatchService;
import app.support.MatchFixture;
import com.fasterxml.jackson.databind.JsonNode;
import io.javalin.Javalin;
import io.javalin.http.HttpStatus;
import org.junit.jupiter.api.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.jupiter.api.Assertions.*;

/** Real HTTP/JSON reader against a local substitute, never a live Riot endpoint. */
class MatchDownloadTest {
    private static final String ID = "EUN1_123456";
    private Javalin upstream;
    private final AtomicInteger status = new AtomicInteger(200);
    private final AtomicInteger requests = new AtomicInteger();
    private final AtomicReference<String> body = new AtomicReference<>(MatchFixture.match(ID).toString());
    private final AtomicReference<String> stored = new AtomicReference<>();

    @BeforeEach void start() {
        upstream = Javalin.create();
        upstream.get("/match", ctx -> {
            requests.incrementAndGet();
            ctx.status(status.get()).header("Retry-After", "12").contentType("application/json").result(body.get());
        });
        upstream.start(0);
    }
    @AfterEach void stop() { if (upstream != null) upstream.stop(); }

    private MatchService service() {
        APIReader reader = new APIReader();
        var dao = new MatchRecordDAO(() -> { throw new AssertionError("No application database"); }) {
            @Override public String findJson(String id) { return stored.get(); }
            @Override public void save(MatchDocument document) { stored.set(document.record().getDetailsJson()); }
        };
        return new MatchService(dao, (region, id) -> reader.getWithJackson(
                "http://localhost:" + upstream.port() + "/match", JsonNode.class));
    }

    @Test void downloadedJsonPreservesUnknownFieldsBeforeTypedMapping() {
        var match = service().getMatch("europe", ID);
        assertEquals(10, match.getInfo().getParticipants().size());
        assertTrue(stored.get().contains("futureRiotField"));
        service().getMatch("europe", ID);
        assertEquals(1, requests.get());
    }

    @Test void realHttpFailuresAreTranslatedWithoutStoringAnErrorResponse() {
        for (int code : new int[]{403, 404, 429, 500, 504}) {
            status.set(code);
            var failure = assertThrows(RiotApiException.class, () -> service().getMatch("europe", ID));
            assertEquals(switch (code) {
                case 403 -> HttpStatus.BAD_GATEWAY;
                case 404 -> HttpStatus.NOT_FOUND;
                case 429 -> HttpStatus.TOO_MANY_REQUESTS;
                default -> HttpStatus.SERVICE_UNAVAILABLE;
            }, failure.getStatus());
            if (code == 429) assertEquals(12L, failure.getRetryAfterSeconds());
            assertNull(stored.get());
        }
    }

    @Test void malformedHttpJsonDoesNotPoisonTheNextAttempt() {
        var service = service();
        body.set("{not valid JSON");
        assertEquals(HttpStatus.BAD_GATEWAY, assertThrows(RiotApiException.class,
                () -> service.getMatch("europe", ID)).getStatus());
        assertNull(stored.get());
        body.set(MatchFixture.match(ID).toString());
        assertEquals(ID, service.getMatch("europe", ID).getMetadata().getMatchId());
        assertEquals(2, requests.get());
    }
}
