package app.client;

import java.util.function.Supplier;
import java.util.function.LongSupplier;
import java.time.Duration;

/** A background request never queues in front of an interactive request. */
public final class RiotTraffic {
    private static final ThreadLocal<Boolean> BACKGROUND = ThreadLocal.withInitial(() -> false);
    static final RiotTraffic SHARED = new RiotTraffic(System::nanoTime, Duration.ofSeconds(5));
    private final LongSupplier clock;
    private final long quietPeriod;
    private int foreground;
    private long lastForeground;
    private boolean seenForeground;

    RiotTraffic(LongSupplier clock, Duration quietPeriod) { this.clock = clock; this.quietPeriod = quietPeriod.toNanos(); }
    public static <T> T background(Supplier<T> operation) {
        boolean previous = BACKGROUND.get(); BACKGROUND.set(true);
        try { return operation.get(); } finally { BACKGROUND.set(previous); }
    }
    static boolean isBackground() { return BACKGROUND.get(); }
    synchronized boolean begin(boolean background) {
        if (background) return foreground == 0 && (!seenForeground || clock.getAsLong() - lastForeground >= quietPeriod);
        foreground++; seenForeground = true; lastForeground = clock.getAsLong(); return true;
    }
    synchronized void end(boolean background) {
        if (!background) { foreground--; lastForeground = clock.getAsLong(); }
    }
    public static final class Deferred extends RuntimeException {
        Deferred() { super("Background Riot collection deferred for interactive traffic."); }
    }
}
