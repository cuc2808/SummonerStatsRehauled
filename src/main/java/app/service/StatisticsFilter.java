package app.service;

import app.client.RiotRegions;
import app.exceptions.ApiException;
import io.javalin.http.HttpStatus;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.*;

/** Validated filters shared by HTTP, database selection and response metadata. */
public record StatisticsFilter(int queueId, String region, String patch, String role,
                               String gameMode, String champion, Long from, Long to, int limit) {
    private static final Set<String> ROLES = Set.of("TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY");
    private static final Set<String> PARAMETERS = Set.of("queueId", "region", "patch", "role", "gameMode", "champion", "from", "to", "limit");

    public static StatisticsFilter parse(Map<String, List<String>> query, boolean championStatistics) {
        for (var entry : query.entrySet()) {
            check(PARAMETERS.contains(entry.getKey()) && entry.getValue().size() == 1,
                    "Unknown or repeated statistics parameter: " + entry.getKey());
        }
        int queue = number(value(query, "queueId"), 420, 1, 100000, "queueId");
        check(!championStatistics || queue == 420, "Champion statistics currently support queueId=420 only.");
        String region = value(query, "region");
        if (region != null) {
            region = region.toLowerCase(Locale.ROOT);
            check(RiotRegions.platformRouting(region) != null, "region must be a supported platform, such as eun1.");
        }
        String patch = value(query, "patch");
        check(patch == null || patch.matches("[0-9]{1,3}\\.[0-9]{1,3}"), "patch must have the format major.minor.");
        String role = value(query, "role");
        if (role != null) role = role.toUpperCase(Locale.ROOT);
        check(role == null || ROLES.contains(role), "Unsupported role.");
        String mode = value(query, "gameMode");
        if (mode != null) mode = mode.toUpperCase(Locale.ROOT);
        check(mode == null || mode.matches("[A-Z0-9_]{1,40}"), "Invalid gameMode.");
        String champion = value(query, "champion");
        check(champion == null || (!championStatistics && champion.matches("[A-Za-z0-9]{1,60}")),
                "champion is a catalog ID filter for player statistics only.");
        Long from = timestamp(value(query, "from")), to = timestamp(value(query, "to"));
        check(from == null || to == null || from < to, "from must be earlier than to.");
        int limit = number(value(query, "limit"), championStatistics ? 1000 : 20, 1, championStatistics ? 1000 : 100, "limit");
        return new StatisticsFilter(queue, region, patch, role, mode, champion, from, to, limit);
    }

    private static String value(Map<String, List<String>> query, String key) {
        if (!query.containsKey(key)) return null;
        String value = query.get(key).getFirst().strip();
        check(!value.isEmpty(), key + " must not be empty.");
        return value;
    }
    private static int number(String value, int fallback, int min, int max, String field) {
        if (value == null) return fallback;
        try {
            int parsed = Integer.parseInt(value);
            check(parsed >= min && parsed <= max, field + " is outside its supported range.");
            return parsed;
        } catch (NumberFormatException e) { throw bad("Invalid " + field + "."); }
    }
    private static Long timestamp(String value) {
        if (value == null) return null;
        try {
            long result = Instant.parse(value).toEpochMilli();
            check(result >= 0, "Dates must not precede the Unix epoch.");
            return result;
        } catch (DateTimeParseException | ArithmeticException e) {
            throw bad("Dates must be ISO-8601 instants, such as 2026-12-01T00:00:00Z.");
        }
    }
    private static void check(boolean valid, String message) { if (!valid) throw bad(message); }
    private static ApiException bad(String message) { return new ApiException(HttpStatus.BAD_REQUEST, message); }
}
