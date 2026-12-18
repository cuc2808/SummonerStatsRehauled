package app.service;

import app.exceptions.ApiException;
import io.javalin.http.HttpStatus;
import java.util.*;

/** Reuses statistics filter validation; no queue parameter means all archived queues. */
public record MatchHistoryFilter(int offset, int limit, String sort, StatisticsFilter selection, boolean filterQueue) {
    public static MatchHistoryFilter parse(Map<String,List<String>> query) {
        Map<String,List<String>> selection = new HashMap<>(query);
        for (String key : List.of("offset","limit","sort")) selection.remove(key);
        int offset = number(query, "offset", 0, 0, 10000);
        int limit = number(query, "limit", 20, 1, 20);
        String sort = value(query, "sort", "newest");
        if (!Set.of("newest","oldest","duration","kills").contains(sort)) throw bad();
        return new MatchHistoryFilter(offset, limit, sort, StatisticsFilter.parse(selection, false), query.containsKey("queueId"));
    }
    private static String value(Map<String,List<String>> query, String key, String fallback) {
        if (!query.containsKey(key)) return fallback;
        if (query.get(key).size() != 1 || query.get(key).getFirst().isBlank()) throw bad();
        return query.get(key).getFirst().strip();
    }
    private static int number(Map<String,List<String>> query, String key, int fallback, int min, int max) {
        try {
            int value = Integer.parseInt(value(query,key,""+fallback));
            if (value < min || value > max) throw bad();
            return value;
        } catch (NumberFormatException e) { throw bad(); }
    }
    private static ApiException bad() { return new ApiException(HttpStatus.BAD_REQUEST, "Invalid match history filters or pagination."); }
}
