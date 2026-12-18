package app.client;

import app.dtos.matchdtos.MatchDTO;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Objects;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;
import java.util.function.Supplier;

/** Bounded cache of completed matches, with one download for overlapping requests. */
public final class MatchResponseCache {
    private record Entry(MatchDTO value, long created) {}
    private final LinkedHashMap<String, Entry> entries = new LinkedHashMap<>(16, 0.75f, true);
    private final ConcurrentHashMap<String, CompletableFuture<MatchDTO>> pending = new ConcurrentHashMap<>();
    private final int maximumEntries;
    private final long lifetime;
    private final LongSupplier clock;

    public MatchResponseCache(int maximumEntries, Duration lifetime) {
        this(maximumEntries, lifetime, System::nanoTime);
    }

    MatchResponseCache(int maximumEntries, Duration lifetime, LongSupplier clock) {
        if (maximumEntries < 1 || lifetime.isNegative() || lifetime.isZero()) throw new IllegalArgumentException();
        this.maximumEntries = maximumEntries;
        this.lifetime = lifetime.toNanos();
        this.clock = clock;
    }

    public MatchDTO get(String key, Supplier<MatchDTO> download) {
        MatchDTO cached = fresh(key);
        if (cached != null) return cached;
        CompletableFuture<MatchDTO> future = new CompletableFuture<>();
        CompletableFuture<MatchDTO> existing = pending.putIfAbsent(key, future);
        if (existing != null) {
            try {
                return existing.join();
            } catch (CompletionException exception) {
                if (exception.getCause() instanceof RuntimeException cause) throw cause;
                if (exception.getCause() instanceof Error cause) throw cause;
                throw exception;
            }
        }
        try {
            cached = fresh(key);
            if (cached == null) {
                cached = Objects.requireNonNull(download.get(), "Missing match response");
                synchronized (entries) {
                    entries.put(key, new Entry(cached, clock.getAsLong()));
                    while (entries.size() > maximumEntries) entries.pollFirstEntry();
                }
            }
            future.complete(cached);
            return cached;
        } catch (RuntimeException | Error exception) {
            future.completeExceptionally(exception);
            throw exception;
        } finally {
            pending.remove(key, future);
        }
    }

    private MatchDTO fresh(String key) {
        synchronized (entries) {
            Entry entry = entries.get(key);
            if (entry == null) return null;
            if (clock.getAsLong() - entry.created() >= lifetime) {
                entries.remove(key);
                return null;
            }
            return entry.value();
        }
    }
}
