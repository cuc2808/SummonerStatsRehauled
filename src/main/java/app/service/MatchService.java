package app.service;

import app.client.MatchResponseCache;
import app.client.RiotRegions;
import app.daos.MatchRecordDAO;
import app.dtos.matchdtos.MatchDTO;
import app.exceptions.RiotApiException;
import app.exceptions.ApiException;
import app.mappers.MatchDocument;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.javalin.http.HttpStatus;
import java.time.Duration;
import java.util.function.BiFunction;

/** Database first, Riot on a miss, with bounded memory and coalesced concurrent requests. */
public class MatchService {
    private static final ObjectMapper JSON = new ObjectMapper();
    private final MatchRecordDAO dao;
    private final BiFunction<String, String, JsonNode> download;
    private final MatchResponseCache cache = new MatchResponseCache(64, Duration.ofMinutes(30));

    public MatchService(MatchRecordDAO dao, BiFunction<String, String, JsonNode> download) {
        this.dao = dao;
        this.download = download;
    }

    public MatchDTO getMatch(String region, String matchId) {
        String routing = routingFor(region, matchId);
        MatchDTO match = cache.get(matchId, () -> {
            String stored = dao.findJson(matchId);
            if (stored != null) return decode(stored);
            JsonNode response = download.apply(routing, matchId);
            MatchDocument document = MatchDocument.from(matchId, response);
            MatchDTO result = decode(document.record().getDetailsJson());
            dao.save(document);
            return result;
        });
        // DTOs are mutable. A caller must not change another request's cached result.
        return JSON.convertValue(match, MatchDTO.class);
    }

    public static String routingFor(String region, String matchId) {
        if (matchId == null || !matchId.matches("[A-Z0-9]{2,4}_[0-9]{1,20}"))
            throw new ApiException(HttpStatus.BAD_REQUEST, "A valid matchId is required.");
        String platform = matchId.substring(0, matchId.indexOf('_'));
        String expected = RiotRegions.platformRouting(platform);
        if (expected == null || region == null || region.isBlank())
            throw new ApiException(HttpStatus.BAD_REQUEST, "A supported match region is required.");
        String actual = RiotRegions.routing(region);
        if (!expected.equals(actual))
            throw new ApiException(HttpStatus.BAD_REQUEST, "Match ID and region do not match.");
        return expected;
    }

    private static MatchDTO decode(String raw) {
        try {
            return JSON.readValue(raw, MatchDTO.class);
        } catch (JsonProcessingException e) {
            throw new RiotApiException(HttpStatus.BAD_GATEWAY, "Could not read the match data.");
        }
    }
}
