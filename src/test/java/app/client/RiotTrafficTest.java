package app.client;

import org.junit.jupiter.api.Test;
import java.time.Duration;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import static org.junit.jupiter.api.Assertions.*;

class RiotTrafficTest {
    @Test void foregroundWinsAndBackgroundScopeIsRestoredAfterFailure() {
        AtomicLong clock=new AtomicLong();
        RiotTraffic traffic=new RiotTraffic(clock::get,Duration.ofSeconds(5));
        assertTrue(traffic.begin(true));
        assertTrue(traffic.begin(false));
        assertFalse(traffic.begin(true));
        traffic.end(false);
        assertFalse(traffic.begin(true));
        clock.set(TimeUnit.SECONDS.toNanos(5));
        assertTrue(traffic.begin(true));
        assertThrows(IllegalStateException.class,() -> RiotTraffic.background(() -> {
            assertTrue(RiotTraffic.isBackground()); throw new IllegalStateException();
        }));
        assertFalse(RiotTraffic.isBackground());
    }
    @Test void applicationAndMethodBudgetsAreAtomicAndReserveCapacityForUsers() {
        AtomicLong clock=new AtomicLong();
        RiotRequestBudget budget=new RiotRequestBudget(clock::get,clock::addAndGet,Duration.ZERO);
        String host="europe.api.riotgames.com";
        budget.observe(host,"8:120","0:120");
        budget.observe(host+"#details","4:120","0:120");
        budget.acquire(host,"details",true);
        budget.acquire(host,"details",true);
        assertThrows(RiotTraffic.Deferred.class,() -> budget.acquire(host,"details",true));
        budget.acquire(host,"details",false);
        budget.acquire(host,"details",false);
        // Failed background admission consumed no application token.
        for (int i=0;i<4;i++) budget.acquire(host,"other",false);
        assertThrows(app.exceptions.RiotApiException.class,() -> budget.acquire(host,"other",false));
    }
    @Test void backgroundHasItsOwnSmallBudgetEvenWithAProductionKey() {
        AtomicLong clock=new AtomicLong();
        RiotRequestBudget budget=new RiotRequestBudget(clock::get,clock::addAndGet,Duration.ZERO);
        String host="europe.api.riotgames.com";
        budget.observe(host,"500:120","0:120");
        budget.observe(host+"#details","500:120","0:120");
        for (int i=0;i<10;i++) budget.acquire(host,"details",true);
        assertThrows(RiotTraffic.Deferred.class,() -> budget.acquire(host,"details",true));
        budget.acquire(host,"details",false);
        assertEquals(APIReader.methodKey("/riot/account/v1/accounts/by-riot-id/name/tag"),
                APIReader.methodKey("/riot/account/v1/accounts/by-riot-id/other/id"));
        assertEquals("match-details",APIReader.methodKey("/lol/match/v5/matches/EUN1_123"));
    }
}
