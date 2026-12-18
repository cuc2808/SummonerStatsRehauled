package app.service;

import app.client.RiotTraffic;
import app.exceptions.RiotApiException;
import app.mappers.MatchDocument;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Supplier;

/** A resumable worker. Network retries happen in later batches, never in a tight loop. */
public final class MatchCollector {
    public interface Source {
        JsonNode league(String platform,String tier,String division,int page);
        String[] ids(CollectionState.Seed seed,long from,long to);
        JsonNode match(String platform,String id);
    }
    public interface Store {
        CollectionState load();
        void checkpoint(CollectionState state);
        boolean full(CollectionConfig config);
        String participant(String platform,int offset);
        boolean exists(String id);
        void save(MatchDocument document);
        void provenance(String id,CollectionState.Seed seed);
    }
    private final CollectionConfig config;
    private final Source source;
    private final Store store;
    private final Clock clock;
    private final AtomicBoolean running = new AtomicBoolean();
    public MatchCollector(CollectionConfig config,Source source,Store store,Clock clock) {
        this.config=config; this.source=source; this.store=store; this.clock=clock;
    }
    public void runBatch() {
        if (!config.enabled() || !running.compareAndSet(false,true)) return;
        try { collect(); } finally { running.set(false); }
    }
    private void collect() {
        CollectionState state=store.load();
        String scope=config.platforms()+":"+config.tiers()+":"+config.patch()+":"+config.lookbackDays();
        if (!scope.equals(state.scope)) {
            state.scope=scope;
            state.seed=null;
            state.pending.clear();
            state.idsLoaded=false;
            state.turn=0;
            state.offsets.clear();
            state.pages.clear();
            state.participantOffsets.clear();
            store.checkpoint(state);
        }
        if (state.cooldownUntil > clock.millis()) return;
        long deadline=clock.millis()+config.seconds()*1000L;
        int requests=0,saved=0,steps=0;
        try {
            while (requests<config.requests() && saved<config.matches() && clock.millis()<deadline && steps++<100) {
                if (Thread.currentThread().isInterrupted()) return;
                if (store.full(config)) { state.status="storage-limit"; break; }
                if (state.seed==null) {
                    int slot=(int)Math.floorMod(state.turn/2,config.platforms().size()*config.tiers().size()*4);
                    String platform=config.platforms().get(slot%config.platforms().size());
                    String tier=config.tiers().get((slot/config.platforms().size())%config.tiers().size());
                    String division=List.of("I","II","III","IV").get(slot/(config.platforms().size()*config.tiers().size()));
                    boolean league=(state.turn++%2==0);
                    if (league) {
                        String key=platform+":"+tier+":"+division;
                        int offset=state.offsets.getOrDefault(key,0);
                        int page=state.pages.getOrDefault(key,1);
                        requests++;
                        JsonNode entries;
                        try { entries=background(() -> source.league(platform,tier,division,page)); }
                        catch (RuntimeException e) { state.turn--; throw e; }
                        if (entries==null || !entries.isArray()) throw new IllegalArgumentException("Invalid league response");
                        int index=offset;
                        if (entries.isEmpty() || index>=entries.size()) {
                            state.offsets.put(key,0);
                            state.pages.put(key,entries.isEmpty() || page>=10?1:page+1);
                        }
                        else {
                            state.offsets.put(key,index+1<entries.size()?index+1:0);
                            if (index+1>=entries.size()) state.pages.put(key,page>=10?1:page+1);
                            String puuid=entries.get(index).path("puuid").asText("");
                            if (validPuuid(puuid)) state.seed=new CollectionState.Seed(platform,puuid,"LEAGUE",tier,division,clock.millis());
                            else state.status="league-entry-without-puuid";
                        }
                    } else {
                        int offset=state.participantOffsets.getOrDefault(platform,0);
                        String puuid=store.participant(platform,offset);
                        state.participantOffsets.put(platform,puuid==null?0:offset+1);
                        if (validPuuid(puuid)) state.seed=new CollectionState.Seed(platform,puuid,"ARCHIVE_PARTICIPANT",null,null,clock.millis());
                    }
                    state.idsLoaded=false;
                    store.checkpoint(state);
                    continue;
                }
                var seed=state.seed;
                if (!state.idsLoaded) {
                    requests++;
                    String[] ids=background(() -> source.ids(seed,seed.observedAt()/1000-config.lookbackDays()*86400L,seed.observedAt()/1000));
                    if (ids==null || ids.length>5) throw new IllegalArgumentException("Invalid match list");
                    state.pending=new ArrayList<>(Arrays.stream(ids).filter(Objects::nonNull)
                            .filter(id -> id.matches(seed.platform()+"_[0-9]+")).distinct().toList());
                    state.idsLoaded=true;
                    store.checkpoint(state);
                    continue;
                }
                if (state.pending.isEmpty()) { state.seed=null; state.idsLoaded=false; store.checkpoint(state); continue; }
                String id=state.pending.getFirst();
                if (store.exists(id)) store.provenance(id,seed);
                else {
                    requests++;
                    JsonNode raw;
                    try { raw=background(() -> source.match(seed.platform(),id)); }
                    catch (RiotApiException e) {
                        if (e.getStatus().getCode()==404) { state.pending.removeFirst(); store.checkpoint(state); continue; }
                        throw e;
                    }
                    MatchDocument document;
                    try { document=MatchDocument.from(id,raw); }
                    catch (RiotApiException e) {
                        state.pending.removeFirst(); state.status="invalid-match"; store.checkpoint(state); continue;
                    }
                    var match=document.record();
                    if (match.getQueueId()==420 && match.getPlatformId().equals(seed.platform())
                            && document.participants().stream().anyMatch(p -> seed.puuid().equals(p.getPuuid()))
                            && match.getGameCreation()>=seed.observedAt()-config.lookbackDays()*86400000L
                            && match.getGameCreation()<=seed.observedAt()
                            && (config.patch().isEmpty() || config.patch().equals(match.getPatch()))) {
                        if (store.full(config)) { state.status="storage-limit"; break; }
                        store.save(document); store.provenance(id,seed);
                        saved++; state.archived++;
                    }
                }
                state.pending.removeFirst(); state.status="ready"; store.checkpoint(state);
            }
        } catch (RiotTraffic.Deferred e) {
            state.status="yielded-to-interactive-traffic";
        } catch (RiotApiException e) {
            long wait=e.getRetryAfterSeconds()==null?300:Math.max(1,e.getRetryAfterSeconds());
            state.cooldownUntil=wait>(Long.MAX_VALUE-clock.millis())/1000?Long.MAX_VALUE:clock.millis()+wait*1000;
            state.status="riot-"+e.getStatus().getCode();
        } catch (IllegalArgumentException e) {
            state.status="invalid-response"; state.cooldownUntil=clock.millis()+300000;
        }
        store.checkpoint(state);
    }
    private static boolean validPuuid(String puuid) { return puuid!=null && puuid.matches("[A-Za-z0-9_-]{1,255}"); }
    private <T> T background(Supplier<T> request) { return RiotTraffic.background(request); }
}
