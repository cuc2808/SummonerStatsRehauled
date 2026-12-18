package app.client;

import app.exceptions.RiotApiException;
import io.javalin.http.HttpStatus;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.function.LongSupplier;

/** Shared by the Riot client; static Data Dragon downloads do not use this budget. */
final class RiotRequestBudget {
    @FunctionalInterface
    interface Sleeper { void sleep(long nanos) throws InterruptedException; }

    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();
    private final LongSupplier clock;
    private final Sleeper sleeper;
    private final long maximumWait;

    RiotRequestBudget() {
        this(System::nanoTime, TimeUnit.NANOSECONDS::sleep, Duration.ofSeconds(2));
    }

    RiotRequestBudget(LongSupplier clock, Sleeper sleeper, Duration maximumWait) {
        this.clock = clock;
        this.sleeper = sleeper;
        this.maximumWait = maximumWait.toNanos();
    }

    static boolean appliesTo(String host) {
        return host != null && host.toLowerCase(Locale.ROOT).endsWith(".api.riotgames.com");
    }

    void acquire(String host) { acquire(host, null, false); }

    void acquire(String host, String method, boolean background) {
        long started = clock.getAsLong();
        while (true) {
            long wait;
            synchronized (buckets) {
                long now = clock.getAsLong();
                var selected = new java.util.ArrayList<Bucket>();
                selected.add(buckets.computeIfAbsent(host, ignored -> new Bucket(now)));
                if (method != null) selected.add(buckets.computeIfAbsent(host + "#" + method, ignored -> new Bucket(now)));
                if (background) selected.add(buckets.computeIfAbsent(host + "#background", ignored -> {
                    Bucket bucket = new Bucket(now);
                    bucket.windows = new LinkedHashMap<>();
                    bucket.windows.put(TimeUnit.SECONDS.toNanos(120), new Window(10, TimeUnit.SECONDS.toNanos(120), now));
                    return bucket;
                }));
                wait = 0;
                for (int i = 0; i < selected.size(); i++) for (Window window : selected.get(i).windows.values()) {
                    window.refresh(now);
                    long ceiling = background && i < selected.size() - 1 ? window.limit / 2 : window.limit;
                    if (window.used >= ceiling) wait = Math.max(wait, window.duration - (now - window.started));
                }
                if (wait == 0) {
                    for (Bucket bucket : selected) for (Window window : bucket.windows.values()) window.used++;
                    return;
                }
                if (background) throw new RiotTraffic.Deferred();
                if (wait > maximumWait - (now - started)) throw new RiotApiException(HttpStatus.TOO_MANY_REQUESTS,
                        "Riot API rate limit exceeded. Please try again later.", Math.max(1, (wait + 999_999_999L) / 1_000_000_000L));
            }
            try { sleeper.sleep(wait); }
            catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                throw new RiotApiException(HttpStatus.SERVICE_UNAVAILABLE, "Waiting for the Riot API was interrupted. Please try again later.");
            }
        }
    }

    void observe(String host, String limitsHeader, String countsHeader) {
        Map<Long, Long> limits = parse(limitsHeader, false);
        if (limits.isEmpty()) return;
        Map<Long, Long> counts = parse(countsHeader, true);
        Bucket bucket = buckets.computeIfAbsent(host, ignored -> new Bucket(clock.getAsLong()));
        synchronized (buckets) {
            long now = clock.getAsLong();
            Map<Long, Window> replacement = new LinkedHashMap<>();
            for (var entry : limits.entrySet()) {
                long duration = TimeUnit.SECONDS.toNanos(entry.getKey());
                Window window = bucket.windows.getOrDefault(duration, new Window(entry.getValue(), duration, now));
                window.refresh(now);
                window.limit = entry.getValue();
                window.used = Math.max(window.used, counts.getOrDefault(entry.getKey(), 1L));
                replacement.put(duration, window);
            }
            bucket.windows = replacement;
        }
    }

    void resumeAfter(String host, Long seconds) {
        if (seconds == null || seconds < 0 || seconds > 86400) return;
        Bucket bucket = buckets.get(host);
        if (bucket == null) return;
        synchronized (buckets) {
            long reset = clock.getAsLong() + TimeUnit.SECONDS.toNanos(seconds);
            for (Window window : bucket.windows.values()) {
                if (window.used >= window.limit) {
                    // Retry-After gives a more precise reset than a newly started local clock.
                    window.started = Math.min(window.started, reset - window.duration);
                }
            }
        }
    }

    private Map<Long, Long> parse(String header, boolean allowZero) {
        Map<Long, Long> result = new LinkedHashMap<>();
        if (header == null) return result;
        for (String pair : header.split(",")) {
            String[] parts = pair.trim().split(":");
            if (parts.length != 2) continue;
            try {
                long value = Long.parseLong(parts[0].trim());
                long seconds = Long.parseLong(parts[1].trim());
                if (value >= (allowZero ? 0 : 1) && value <= Integer.MAX_VALUE && seconds > 0 && seconds <= 86400) {
                    result.merge(seconds, value, allowZero ? Math::max : Math::min);
                }
            } catch (NumberFormatException ignored) {
                // Ignore malformed limits; retain the conservative defaults if none are valid.
            }
        }
        return result;
    }

    private static final class Bucket {
        Map<Long, Window> windows = new LinkedHashMap<>();
        Bucket(long now) {
            windows.put(TimeUnit.SECONDS.toNanos(1), new Window(20, TimeUnit.SECONDS.toNanos(1), now));
            windows.put(TimeUnit.SECONDS.toNanos(120), new Window(100, TimeUnit.SECONDS.toNanos(120), now));
        }
    }

    private static final class Window {
        long limit;
        final long duration;
        long started;
        long used;
        Window(long limit, long duration, long started) {
            this.limit = limit;
            this.duration = duration;
            this.started = started;
        }
        void refresh(long now) {
            if (now - started >= duration) {
                started = now;
                used = 0;
            }
        }
    }
}
