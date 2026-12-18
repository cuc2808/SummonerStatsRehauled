package app.service;

import app.client.RiotApiClient;
import app.daos.*;
import app.dtos.matchdtos.TimelineDTO;
import app.exceptions.ApiException;
import app.mappers.TimelineMapper;
import app.mappers.MatchTeams;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.*;
import io.javalin.http.HttpStatus;
import java.util.function.BiFunction;

public final class TimelineService {
    private static final ObjectMapper JSON = new ObjectMapper();
    private final TimelineDAO timelines;
    private final MatchRecordDAO matches;
    private final BiFunction<String,String,JsonNode> download;
    private final Object[] locks = new Object[32];
    public TimelineService() { this(new TimelineDAO(), new MatchRecordDAO(), new RiotApiClient()::getTimeline); }
    public TimelineService(TimelineDAO timelines, MatchRecordDAO matches, BiFunction<String,String,JsonNode> download) {
        this.timelines = timelines; this.matches = matches; this.download = download;
        java.util.Arrays.setAll(locks, ignored -> new Object());
    }
    public TimelineDTO get(String region, String id) {
        String routing = MatchService.routingFor(region, id);
        // Striped locks bound memory and coalesce concurrent misses within this backend instance.
        synchronized (locks[Math.floorMod(id.hashCode(), locks.length)]) {
            String match = matches.findJson(id);
            if (match == null) throw new ApiException(HttpStatus.NOT_FOUND, "Open the match details before loading its timeline.");
            JsonNode matchData = decode(match);
            if (MatchTeams.isArena(matchData.path("info")))
                throw new ApiException(HttpStatus.BAD_REQUEST, "Timeline is not available for Arena matches.");
            for (JsonNode player : matchData.path("info").path("participants")) {
                int team = player.path("teamId").asInt();
                if (team != 100 && team != 200)
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Timeline currently supports matches with blue and red teams only.");
            }
            String stored = timelines.find(id);
            JsonNode raw = stored == null ? download.apply(routing, id) : decode(stored);
            TimelineDTO result = new TimelineMapper().map(id, matchData, raw);
            if (stored == null) timelines.save(id, raw.toString());
            return result;
        }
    }
    private JsonNode decode(String raw) {
        try { return JSON.readTree(raw); }
        catch (JsonProcessingException e) { throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not read archived timeline data."); }
    }
}
