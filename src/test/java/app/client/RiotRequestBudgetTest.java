package app.client;

import app.exceptions.RiotApiException;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.ArrayList;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;

class RiotRequestBudgetTest {
    private static final String EUROPE = "europe.api.riotgames.com";

    @Test
    void spacesBurstsButRejectsLongWaitsWithRetryAfter() {
        AtomicLong clock = new AtomicLong();
        RiotRequestBudget budget = new RiotRequestBudget(clock::get, clock::addAndGet, Duration.ofSeconds(2));
        budget.acquire(EUROPE);
        budget.observe(EUROPE, "2:1,3:120", "1:1,1:120");
        budget.acquire(EUROPE);
        budget.acquire(EUROPE);
        assertEquals(TimeUnit.SECONDS.toNanos(1), clock.get());
        RiotApiException error = assertThrows(RiotApiException.class, () -> budget.acquire(EUROPE));
        assertEquals(429, error.getCode());
        assertEquals(119L, error.getRetryAfterSeconds());
        assertEquals(TimeUnit.SECONDS.toNanos(1), clock.get());
    }

    @Test
    void learnsTheKeysActualLimitsInsteadOfKeepingFallbackLimits() {
        AtomicLong clock = new AtomicLong();
        RiotRequestBudget budget = new RiotRequestBudget(clock::get, clock::addAndGet, Duration.ofSeconds(2));
        budget.acquire(EUROPE);
        budget.observe(EUROPE, "500:10,30000:600", "1:10,1:600");
        for (int i = 0; i < 150; i++) budget.acquire(EUROPE);
        assertEquals(0, clock.get());
    }

    @Test
    void accountsForOtherRequestsMadeWithTheKeyAndUsesServerResetTime() {
        AtomicLong clock = new AtomicLong();
        RiotRequestBudget budget = new RiotRequestBudget(clock::get, clock::addAndGet, Duration.ofSeconds(2));
        budget.acquire(EUROPE);
        budget.observe(EUROPE, "20:1,100:120", "20:1,100:120");
        assertEquals(120L, assertThrows(RiotApiException.class, () -> budget.acquire(EUROPE)).getRetryAfterSeconds());
        budget.resumeAfter(EUROPE, 3L);
        clock.addAndGet(TimeUnit.SECONDS.toNanos(3));
        assertDoesNotThrow(() -> budget.acquire(EUROPE));
    }

    @Test
    void malformedHeadersKeepTheFallbackAndRegionsRemainIndependent() {
        AtomicLong clock = new AtomicLong();
        RiotRequestBudget budget = new RiotRequestBudget(clock::get, clock::addAndGet, Duration.ZERO);
        budget.observe(EUROPE, "bad,0:1,2:0,1:999999999999999999999", "bad");
        for (int i = 0; i < 20; i++) budget.acquire(EUROPE);
        assertThrows(RiotApiException.class, () -> budget.acquire(EUROPE));
        assertDoesNotThrow(() -> budget.acquire("eun1.api.riotgames.com"));
        assertTrue(RiotRequestBudget.appliesTo(EUROPE));
        assertFalse(RiotRequestBudget.appliesTo("ddragon.leagueoflegends.com"));
    }

    @Test
    void overlappingRequestsReserveTheSameBudgetAtomically() throws Exception {
        RiotRequestBudget budget = new RiotRequestBudget(() -> 0L, ignored -> fail("Unexpected sleep"), Duration.ZERO);
        budget.observe(EUROPE, "10:120", "0:120");
        AtomicInteger admitted = new AtomicInteger();
        try (var executor = Executors.newFixedThreadPool(8)) {
            var tasks = new ArrayList<Callable<Void>>();
            for (int i = 0; i < 80; i++) {
                tasks.add(() -> {
                    try {
                        budget.acquire(EUROPE);
                        admitted.incrementAndGet();
                    } catch (RiotApiException expected) {
                        assertEquals(429, expected.getCode());
                    }
                    return null;
                });
            }
            for (var result : executor.invokeAll(tasks)) result.get();
        }
        assertEquals(10, admitted.get());
    }
}
