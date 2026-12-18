package app.controllers;

import app.client.RiotApiClient;
import app.dtos.matchdtos.MatchRequestDTO;
import app.dtos.matchdtos.MatchDTO;
import app.exceptions.ApiException;
import app.service.MatchService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.javalin.http.Context;
import io.javalin.http.HttpStatus;
import java.util.function.BiFunction;

public class MatchController {
    private static final ObjectMapper JSON = new ObjectMapper();
    private final BiFunction<String, String, MatchDTO> find;

    public MatchController() { this(new RiotApiClient()::getMatchFromId); }
    public MatchController(BiFunction<String, String, MatchDTO> find) { this.find = find; }

    /** Keep the existing POST contract; only matchId and region are required. */
    public void getMatchDetails(Context ctx) {
        MatchRequestDTO request;
        try {
            request = JSON.readValue(ctx.body(), MatchRequestDTO.class);
        } catch (JsonProcessingException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Request body must be a valid match request.");
        }
        if (request == null) throw new ApiException(HttpStatus.BAD_REQUEST, "A match request is required.");
        respond(ctx, request.region(), request.matchId());
    }

    public void getMatch(Context ctx) {
        respond(ctx, ctx.queryParam("region"), ctx.pathParam("matchId"));
    }

    private void respond(Context ctx, String region, String matchId) {
        String routing = MatchService.routingFor(region, matchId);
        ctx.status(HttpStatus.OK).json(find.apply(routing, matchId));
    }
}
