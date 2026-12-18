package app.client;

import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** Platform prefixes also identify the regional cluster for historical matches. */
public final class RiotRegions {
    private RiotRegions() {}
    private static final Map<String, String> ROUTING = Map.ofEntries(
            Map.entry("EUW1", "europe"), Map.entry("EUN1", "europe"), Map.entry("TR1", "europe"),
            Map.entry("RU", "europe"), Map.entry("ME1", "europe"),
            Map.entry("NA1", "americas"), Map.entry("BR1", "americas"), Map.entry("LA1", "americas"), Map.entry("LA2", "americas"),
            Map.entry("KR", "asia"), Map.entry("JP1", "asia"),
            Map.entry("OC1", "sea"), Map.entry("PH2", "sea"), Map.entry("SG2", "sea"),
            Map.entry("TH2", "sea"), Map.entry("TW2", "sea"), Map.entry("VN2", "sea"));

    public static String routing(String region) {
        if (region == null) return null;
        String normalized = region.strip().toLowerCase(Locale.ROOT);
        if (Set.of("europe", "americas", "asia", "sea").contains(normalized)) return normalized;
        return platformRouting(normalized);
    }

    public static String platformRouting(String platform) {
        return platform == null ? null : ROUTING.get(platform.toUpperCase(Locale.ROOT));
    }
}
