package app.service;

import app.client.RiotApiClient;
import app.daos.CollectionDAO;
import com.fasterxml.jackson.databind.JsonNode;
import org.slf4j.LoggerFactory;
import java.time.Clock;
import java.util.concurrent.*;

/** Disabled by default. Configuration/schema failures never stop the web application. */
public final class CollectionScheduler implements AutoCloseable {
    private ScheduledExecutorService executor;
    public void start() {
        if (executor!=null) return;
        try {
            CollectionConfig config=CollectionConfig.from(System.getenv());
            if (!config.enabled()) return;
            CollectionDAO store=new CollectionDAO();
            store.load(); // Fail closed if the explicit migration has not been applied.
            RiotApiClient client=new RiotApiClient();
            MatchCollector worker=new MatchCollector(config,new MatchCollector.Source() {
                public JsonNode league(String platform,String tier,String division,int page) { return client.collectionLeague(platform,tier,division,page); }
                public String[] ids(CollectionState.Seed seed,long from,long to) { return client.collectionIds(seed.platform(),seed.puuid(),from,to); }
                public JsonNode match(String platform,String id) { return client.collectionMatch(platform,id); }
            },store,Clock.systemUTC());
            executor=Executors.newSingleThreadScheduledExecutor(r -> { Thread t=new Thread(r,"riot-match-collector"); t.setDaemon(true); return t; });
            executor.scheduleWithFixedDelay(() -> {
                try { worker.runBatch(); }
                catch (RuntimeException e) {
                    // No URLs, keys, PUUIDs or raw exception messages in operational logs.
                    LoggerFactory.getLogger(CollectionScheduler.class).warn("Match collection batch failed; checkpoint retained for the next run");
                }
            },config.intervalSeconds(),config.intervalSeconds(),TimeUnit.SECONDS);
            LoggerFactory.getLogger(CollectionScheduler.class).info("Bounded match collection enabled; single collector instance required");
        } catch (RuntimeException e) {
            LoggerFactory.getLogger(CollectionScheduler.class).warn("Match collection disabled: check collector configuration and migration");
        }
    }
    @Override public void close() { if (executor!=null) { executor.shutdownNow(); executor=null; } }
}
