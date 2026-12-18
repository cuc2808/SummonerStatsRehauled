package app.service;

import app.exceptions.ApiException;
import org.junit.jupiter.api.Test;
import java.util.List;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;

class StatisticsFilterTest {
    @Test void defaultsAreExplicitAndNormalizeSupportedFilters() {
        var player = StatisticsFilter.parse(Map.of(), false);
        assertEquals(420, player.queueId()); assertEquals(20, player.limit());
        assertEquals(1000, StatisticsFilter.parse(Map.of(), true).limit());
        var selected = StatisticsFilter.parse(Map.of("region", List.of("EUN1"), "role", List.of("middle"),
                "patch", List.of("16.24"), "gameMode", List.of("classic"), "champion", List.of("Ahri"),
                "from", List.of("2025-12-01T00:00:00Z"), "to", List.of("2025-12-02T00:00:00Z")), false);
        assertEquals("eun1", selected.region()); assertEquals("MIDDLE", selected.role());
        assertEquals("CLASSIC", selected.gameMode()); assertEquals(86400000, selected.to() - selected.from());
    }

    @Test void unsupportedOrMalformedFiltersAreRejectedRatherThanIgnored() {
        for (var entry : List.of(Map.entry("rank", "GOLD"), Map.entry("role", "SUPPORT"),
                Map.entry("region", "europe"), Map.entry("patch", "16.24.123"), Map.entry("from", "yesterday"),
                Map.entry("limit", "101"), Map.entry("queueId", "0"), Map.entry("gameMode", "' OR 1=1"),
                Map.entry("champion", "../Ahri"), Map.entry("region", "ASIA"), Map.entry("limit", ""))) {
            assertThrows(ApiException.class, () -> StatisticsFilter.parse(Map.of(entry.getKey(), List.of(entry.getValue())), false));
        }
        assertThrows(ApiException.class, () -> StatisticsFilter.parse(Map.of("limit", List.of("10", "20")), false));
        assertThrows(ApiException.class, () -> StatisticsFilter.parse(Map.of("limit", List.of()), false));
        assertThrows(ApiException.class, () -> StatisticsFilter.parse(Map.of("queueId", List.of("450")), true));
        assertThrows(ApiException.class, () -> StatisticsFilter.parse(Map.of("champion", List.of("Ahri")), true));
        assertThrows(ApiException.class, () -> StatisticsFilter.parse(Map.of("from", List.of("2025-12-02T00:00:00Z"),
                "to", List.of("2025-12-01T00:00:00Z")), false));
        assertThrows(ApiException.class, () -> StatisticsFilter.parse(Map.of("limit", List.of("2147483648")), false));
        assertThrows(ApiException.class, () -> StatisticsFilter.parse(Map.of("from", List.of("1969-12-01T00:00:00Z")), false));
    }
}
