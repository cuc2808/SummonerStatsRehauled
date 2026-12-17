package app.client;

import app.dtos.matchdtos.MatchDTO;
import app.exceptions.RiotApiException;
import io.javalin.http.HttpStatus;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.ArrayList;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;

class MatchResponseCacheTest {
    @Test
    void reusesSharedMatchDataAndExpiresIt() {
        AtomicLong clock = new AtomicLong();
        MatchResponseCache cache = new MatchResponseCache(2, Duration.ofMinutes(30), clock::get);
        AtomicInteger downloads = new AtomicInteger();
        var download = (java.util.function.Supplier<MatchDTO>) () -> {
            downloads.incrementAndGet();
            return new MatchDTO();
        };
        MatchDTO match = cache.get("europe/shared-match", download);
        assertSame(match, cache.get("europe/shared-match", download));
        assertEquals(1, downloads.get());
        clock.addAndGet(Duration.ofMinutes(30).toNanos());
        assertNotSame(match, cache.get("europe/shared-match", download));
        assertEquals(2, downloads.get());
    }

    @Test
    void evictsTheLeastRecentlyUsedMatchAndSeparatesRegions() {
        MatchResponseCache cache = new MatchResponseCache(2, Duration.ofMinutes(30));
        MatchDTO europe = cache.get("europe/one", MatchDTO::new);
        MatchDTO asia = cache.get("asia/one", MatchDTO::new);
        assertNotSame(europe, asia);
        assertSame(europe, cache.get("europe/one", MatchDTO::new));
        cache.get("europe/two", MatchDTO::new);
        assertNotSame(asia, cache.get("asia/one", MatchDTO::new));
    }

    @Test
    void overlappingRequestsDownloadAMatchOnlyOnce() throws Exception {
        MatchResponseCache cache = new MatchResponseCache(2, Duration.ofMinutes(30));
        AtomicInteger downloads = new AtomicInteger();
        CountDownLatch ready = new CountDownLatch(8);
        CountDownLatch start = new CountDownLatch(1);
        MatchDTO match = new MatchDTO();
        try (var executor = Executors.newFixedThreadPool(8)) {
            var tasks = new ArrayList<Callable<MatchDTO>>();
            for (int i = 0; i < 8; i++) {
                tasks.add(() -> {
                    ready.countDown();
                    assertTrue(start.await(10, TimeUnit.SECONDS));
                    return cache.get("europe/shared", () -> {
                        downloads.incrementAndGet();
                        return match;
                    });
                });
            }
            var results = tasks.stream().map(executor::submit).toList();
            assertTrue(ready.await(10, TimeUnit.SECONDS));
            start.countDown();
            for (var result : results) assertSame(match, result.get());
        }
        assertEquals(1, downloads.get());
    }

    @Test
    void aFailedDownloadCanBeRetriedWithoutCachingTheError() {
        MatchResponseCache cache = new MatchResponseCache(2, Duration.ofMinutes(30));
        RiotApiException limited = new RiotApiException(HttpStatus.TOO_MANY_REQUESTS, "Wait", 30L);
        assertSame(limited, assertThrows(RiotApiException.class,
                () -> cache.get("europe/one", () -> { throw limited; })));
        MatchDTO recovered = new MatchDTO();
        assertSame(recovered, cache.get("europe/one", () -> recovered));
    }
}
