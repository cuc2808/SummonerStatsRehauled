package app.service;

import app.client.RiotRegions;
import java.util.*;

/** Small bounded batches, ranked solo only. */
public record CollectionConfig(boolean enabled, List<String> platforms, List<String> tiers,
        int requests, int matches, int seconds, int lookbackDays, int intervalSeconds,
        long archiveLimit, long databaseBytes, String patch) {
    public CollectionConfig {
        platforms = List.copyOf(platforms); tiers = List.copyOf(tiers);
        if (platforms.isEmpty() || platforms.size() > 20 || platforms.stream().anyMatch(p -> !p.equals(p.toUpperCase(Locale.ROOT)) || RiotRegions.platformRouting(p) == null)
                || tiers.isEmpty() || tiers.stream().anyMatch(t -> !Set.of("IRON","BRONZE","SILVER","GOLD","PLATINUM","EMERALD","DIAMOND").contains(t))
                || requests < 1 || requests > 10 || matches < 1 || matches > 5 || seconds < 1 || seconds > 60
                || lookbackDays < 1 || lookbackDays > 30 || intervalSeconds < 120 || intervalSeconds > 86400
                || archiveLimit < 1 || archiveLimit > 100000 || databaseBytes < 1048576
                || patch == null || (!patch.isEmpty() && !patch.matches("[0-9]{1,3}[.][0-9]{1,3}")))
            throw new IllegalArgumentException("Invalid collector configuration");
    }
    public static CollectionConfig from(Map<String,String> env) {
        String flag = env.getOrDefault("COLLECTOR_ENABLED","false");
        if (!Set.of("true","false").contains(flag)) throw new IllegalArgumentException("Invalid collector flag");
        return new CollectionConfig(Boolean.parseBoolean(flag), csv(env,"COLLECTOR_PLATFORMS","EUN1,EUW1"),
                csv(env,"COLLECTOR_TIERS","SILVER,GOLD,PLATINUM"), number(env,"COLLECTOR_REQUESTS",8),
                number(env,"COLLECTOR_MATCHES",3), number(env,"COLLECTOR_SECONDS",45),
                number(env,"COLLECTOR_LOOKBACK_DAYS",7), number(env,"COLLECTOR_INTERVAL_SECONDS",300),
                number(env,"COLLECTOR_ARCHIVE_LIMIT",5000), Long.parseLong(env.getOrDefault("COLLECTOR_DATABASE_BYTES","1073741824")),
                env.getOrDefault("COLLECTOR_PATCH",""));
    }
    private static int number(Map<String,String> env,String key,int fallback) { return Integer.parseInt(env.getOrDefault(key,""+fallback)); }
    private static List<String> csv(Map<String,String> env,String key,String fallback) {
        return Arrays.stream(env.getOrDefault(key,fallback).split(",",-1)).map(String::strip).map(s -> s.toUpperCase(Locale.ROOT)).distinct().toList();
    }
}
