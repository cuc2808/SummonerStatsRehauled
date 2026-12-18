package app.service;

import app.daos.MatchRecordDAO;
import app.exceptions.ApiException;
import app.exceptions.RiotApiException;
import app.mappers.MatchDocument;
import app.mappers.MatchMapper;
import app.support.MatchFixture;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.javalin.http.HttpStatus;
import org.junit.jupiter.api.Test;
import java.util.ArrayList;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.jupiter.api.Assertions.*;

class MatchServiceTest {
    private static final String ID = "EUN1_123456";
    private final AtomicReference<String> stored = new AtomicReference<>();
    private final AtomicInteger saves = new AtomicInteger();
    private final MatchRecordDAO dao = new MatchRecordDAO(() -> { throw new AssertionError("No database in unit test"); }) {
        @Override public String findJson(String id) { return stored.get(); }
        @Override public void save(MatchDocument document) { saves.incrementAndGet(); stored.set(document.record().getDetailsJson()); }
    };

    @Test void concurrentProfilesShareOneDownloadAndCallersCannotMutateCachedData() throws Exception {
        var calls = new AtomicInteger();
        var service = new MatchService(dao, (region, id) -> { calls.incrementAndGet(); return MatchFixture.match(id); });
        var start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(8)) {
            var work = new ArrayList<Callable<String>>();
            for (int i = 0; i < 16; i++) work.add(() -> {
                assertTrue(start.await(5, TimeUnit.SECONDS));
                return service.getMatch("eun1", ID).getMetadata().getMatchId();
            });
            var results = work.stream().map(executor::submit).toList();
            start.countDown();
            for (var result : results) assertEquals(ID, result.get(10, TimeUnit.SECONDS));
        }
        service.getMatch("europe", ID).getInfo().getParticipants().clear();
        assertEquals(10, service.getMatch("europe", ID).getInfo().getParticipants().size());
        assertEquals(1, calls.get()); assertEquals(1, saves.get());
    }

    @Test void riotFailuresAreNotSavedOrCachedAndRetryCanSucceed() {
        for (HttpStatus status : new HttpStatus[]{HttpStatus.TOO_MANY_REQUESTS, HttpStatus.NOT_FOUND,
                HttpStatus.SERVICE_UNAVAILABLE, HttpStatus.GATEWAY_TIMEOUT}) {
            stored.set(null);
            var calls = new AtomicInteger();
            var error = new RiotApiException(status, "External request failed", 30L);
            var service = new MatchService(dao, (region, id) -> {
                if (calls.getAndIncrement() == 0) throw error;
                return MatchFixture.match(id);
            });
            int before = saves.get();
            assertSame(error, assertThrows(RiotApiException.class, () -> service.getMatch("europe", ID)));
            assertEquals(before, saves.get());
            assertEquals(ID, service.getMatch("europe", ID).getMetadata().getMatchId());
            assertEquals(2, calls.get());
        }
    }

    @Test void incompleteMismatchedOrDuplicateResponsesAreNeverArchived() {
        var badResponses = new ArrayList<com.fasterxml.jackson.databind.JsonNode>();
        badResponses.add(new ObjectMapper().createObjectNode());
        badResponses.add(MatchFixture.match("EUN1_999"));
        var duplicate = MatchFixture.match(ID);
        ((com.fasterxml.jackson.databind.node.ObjectNode)duplicate.path("info").path("participants").get(1)).put("puuid", "player-1");
        badResponses.add(duplicate);
        var truncated = MatchFixture.match(ID);
        ((com.fasterxml.jackson.databind.node.ArrayNode) truncated.path("info").path("participants")).remove(9);
        badResponses.add(truncated);
        var partial = MatchFixture.match(ID);
        partial.withObject("info").remove("teams"); badResponses.add(partial);
        var wrongType = MatchFixture.match(ID);
        ((com.fasterxml.jackson.databind.node.ObjectNode)wrongType.path("info").path("participants").get(0)).put("kills", "not a number");
        badResponses.add(wrongType);
        for (var bad : badResponses) {
            var service = new MatchService(dao, (region, id) -> bad);
            assertEquals(HttpStatus.BAD_GATEWAY, assertThrows(RiotApiException.class,
                    () -> service.getMatch("europe", ID)).getStatus());
        }
        assertEquals(0, saves.get());
    }

    @Test void databaseFailureDoesNotLeaveAFalseMemoryCacheHit() {
        var attempts = new AtomicInteger();
        var broken = new MatchRecordDAO(() -> { throw new AssertionError(); }) {
            @Override public String findJson(String id) { return null; }
            @Override public void save(MatchDocument document) {
                if (attempts.incrementAndGet() == 1) throw new IllegalStateException("Database unavailable");
            }
        };
        var service = new MatchService(broken, (region, id) -> MatchFixture.match(id));
        assertThrows(IllegalStateException.class, () -> service.getMatch("europe", ID));
        assertEquals(ID, service.getMatch("europe", ID).getMetadata().getMatchId());
        assertEquals(2, attempts.get());
    }

    @Test void invalidRequestsNeverReachStorageOrRiot() {
        var service = new MatchService(dao, (region, id) -> { fail("Must validate before calling Riot"); return null; });
        for (String id : new String[]{"../test", "EUN1_1?api_key=bad", "INVALID_123", "", "EUN1_-1", "ASIA_123", "SEA_123"}) {
            assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ApiException.class, () -> service.getMatch("europe", id)).getStatus());
        }
        assertThrows(ApiException.class, () -> service.getMatch("asia", ID));
        assertThrows(ApiException.class, () -> service.getMatch(null, ID));
        assertEquals("europe", MatchService.routingFor("me1", "ME1_123"));
    }

    @Test void previewMappingKeepsDurationAndTimestampInCorrectFields() throws Exception {
        var dto = new ObjectMapper().treeToValue(MatchFixture.match(ID), app.dtos.matchdtos.MatchDTO.class);
        MatchMapper mapper = new MatchMapper();
        var preview = mapper.toEntity(dto, "player-1"); preview.setRegion("eun1");
        var fromEntity = mapper.toDTO(preview);
        var fromMatch = mapper.toDTO(dto, "player-1", "eun1");
        assertEquals(1800, fromEntity.gameDuration()); assertEquals(1700000000000L, fromEntity.gameCreation());
        assertEquals(fromEntity, fromMatch);
    }
}
