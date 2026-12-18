package app.service;

import app.exceptions.RiotApiException;
import app.mappers.MatchDocument;
import app.support.MatchFixture;
import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.javalin.http.HttpStatus;
import org.junit.jupiter.api.Test;
import java.time.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class MatchCollectorTest {
    private static final long NOW=1700003600000L;
    private static final Clock CLOCK=Clock.fixed(Instant.ofEpochMilli(NOW),ZoneOffset.UTC);
    private static final ObjectMapper JSON=new ObjectMapper();
    private static CollectionConfig config(int requests,int matches) {
        return new CollectionConfig(true,List.of("EUN1","EUW1"),List.of("GOLD"),requests,matches,45,7,300,5000,1073741824L,"");
    }
    private static final class Memory implements MatchCollector.Store {
        CollectionState state=new CollectionState();
        Set<String> matches=new HashSet<>();
        Map<String,CollectionState.Seed> origins=new HashMap<>();
        boolean full;
        int saveCalls;
        public CollectionState load() { try { return JSON.readValue(JSON.writeValueAsString(state),CollectionState.class); } catch (Exception e) { throw new RuntimeException(e); } }
        public void checkpoint(CollectionState value) { try { state=JSON.readValue(JSON.writeValueAsString(value),CollectionState.class); } catch (Exception e) { throw new RuntimeException(e); } }
        public boolean full(CollectionConfig config) { return full; }
        public String participant(String platform,int offset) { return offset==0?"player-1":null; }
        public boolean exists(String id) { return matches.contains(id); }
        public void save(MatchDocument document) { matches.add(document.record().getMatchId()); saveCalls++; }
        public void provenance(String id,CollectionState.Seed seed) { origins.putIfAbsent(id,seed); }
    }
    private static class Source implements MatchCollector.Source {
        int calls, downloads;
        List<String> leagueStrata=new ArrayList<>();
        RuntimeException failure;
        public JsonNode league(String platform,String tier,String division,int page) {
            calls++; leagueStrata.add(platform+":"+tier+":"+division);
            var entries=JSON.createArrayNode();
            entries.addObject().put("puuid","player-1");
            return entries;
        }
        public String[] ids(CollectionState.Seed seed,long from,long to) {
            calls++;
            assertEquals(7*86400,to-from);
            return new String[]{seed.platform()+"_1",seed.platform()+"_1",seed.platform()+"_2","NA1_999"};
        }
        public JsonNode match(String platform,String id) {
            calls++; downloads++;
            if (failure!=null) throw failure;
            return MatchFixture.match(id);
        }
    }
    @Test void disabledAndStorageCappedCollectorsMakeNoNetworkRequests() {
        Memory store=new Memory(); Source source=new Source();
        new MatchCollector(CollectionConfig.from(Map.of()),source,store,CLOCK).runBatch();
        store.full=true;
        new MatchCollector(config(8,3),source,store,CLOCK).runBatch();
        assertEquals(0,source.calls); assertEquals("storage-limit",store.state.status);
        assertThrows(IllegalArgumentException.class,() -> CollectionConfig.from(Map.of("COLLECTOR_REQUESTS","500")));
    }
    @Test void boundsRequestsAndNewMatchesAndResumesWithoutDownloadingDuplicates() {
        Memory store=new Memory(); Source source=new Source();
        new MatchCollector(config(3,1),source,store,CLOCK).runBatch();
        assertEquals(3,source.calls); assertEquals(1,store.matches.size());
        assertEquals(List.of("EUN1_2"),store.state.pending);
        // New worker simulates a restart. The previously fetched ID list survives.
        new MatchCollector(config(3,1),source,store,CLOCK).runBatch();
        assertEquals(4,source.calls); assertEquals(2,source.downloads); assertEquals(2,store.matches.size());
        assertEquals("GOLD",store.origins.get("EUN1_1").tier());
        store.state.pending=new ArrayList<>(List.of("EUN1_1"));
        new MatchCollector(config(1,1),source,store,CLOCK).runBatch();
        assertEquals(2,source.downloads);
    }
    @Test void respectsRetryAfterAndRetainsPendingMatchWithoutImmediateRetry() {
        Memory store=new Memory(); Source source=new Source();
        source.failure=new RiotApiException(HttpStatus.TOO_MANY_REQUESTS,"rate limited",600L);
        new MatchCollector(config(8,3),source,store,CLOCK).runBatch();
        assertEquals(List.of("EUN1_1","EUN1_2"),store.state.pending);
        assertEquals(NOW+600000,store.state.cooldownUntil);
        int calls=source.calls;
        new MatchCollector(config(8,3),source,store,CLOCK).runBatch();
        assertEquals(calls,source.calls); assertEquals(0,store.saveCalls);
    }
    @Test void filtersQueuePatchAndOldMatchesBeforeSaving() {
        Memory store=new Memory();
        Source source=new Source() {
            @Override public JsonNode match(String platform,String id) {
                var match=MatchFixture.match(id);
                ((ObjectNode)match.path("info")).put("queueId",450);
                return match;
            }
        };
        new MatchCollector(config(4,3),source,store,CLOCK).runBatch();
        assertEquals(0,store.saveCalls);
        var defaults=config(4,3);
        var patch=new CollectionConfig(true,defaults.platforms(),defaults.tiers(),4,3,45,7,300,5000,1073741824,"99.1");
        Memory patchStore=new Memory();
        new MatchCollector(patch,new Source(),patchStore,CLOCK).runBatch();
        assertEquals(0,patchStore.saveCalls);
        Memory oldStore=new Memory();
        new MatchCollector(config(4,3),new Source(),oldStore,Clock.fixed(Instant.ofEpochMilli(NOW+30*86400000L),ZoneOffset.UTC)).runBatch();
        assertEquals(0,oldStore.saveCalls);
    }
    @Test void rotatesLeagueAcrossBothPlatformsAndAllDivisions() {
        Memory store=new Memory();
        Source source=new Source() {
            @Override public String[] ids(CollectionState.Seed seed,long from,long to) { calls++; return new String[0]; }
        };
        var worker=new MatchCollector(config(8,3),source,store,CLOCK);
        for (int i=0;i<10;i++) worker.runBatch();
        assertTrue(source.leagueStrata.contains("EUN1:GOLD:I"));
        assertTrue(source.leagueStrata.contains("EUW1:GOLD:I"));
        assertTrue(source.leagueStrata.contains("EUN1:GOLD:IV"));
        assertTrue(source.leagueStrata.contains("EUW1:GOLD:IV"));
    }

    @Test void skipsUnavailableOrMalformedMatchesAndStopsAtTheTimeBoundary() {
        Memory store=new Memory();
        Source source=new Source() {
            @Override public String[] ids(CollectionState.Seed seed,long from,long to) {
                calls++; return new String[]{"EUN1_1","EUN1_2","EUN1_3"};
            }
            @Override public JsonNode match(String platform,String id) {
                calls++;
                if (id.endsWith("_1")) throw new RiotApiException(HttpStatus.NOT_FOUND,"gone");
                if (id.endsWith("_2")) return JSON.createObjectNode();
                return MatchFixture.match(id);
            }
        };
        new MatchCollector(config(8,1),source,store,CLOCK).runBatch();
        assertEquals(Set.of("EUN1_3"),store.matches);
        assertTrue(store.state.pending.isEmpty());

        var now=new java.util.concurrent.atomic.AtomicLong(NOW);
        Clock advancing=new Clock() {
            public ZoneId getZone() { return ZoneOffset.UTC; }
            public Clock withZone(ZoneId zone) { return this; }
            public Instant instant() { return Instant.ofEpochMilli(now.get()); }
        };
        Memory timedStore=new Memory();
        Source slow=new Source() {
            @Override public JsonNode league(String platform,String tier,String division,int page) {
                var response=super.league(platform,tier,division,page);
                now.addAndGet(46000); return response;
            }
        };
        new MatchCollector(config(8,3),slow,timedStore,advancing).runBatch();
        assertEquals(1,slow.calls);
        assertNotNull(timedStore.state.seed);
        assertFalse(timedStore.state.idsLoaded);
    }
}
