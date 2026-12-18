package app.routes;

import app.service.MatchAnalysisService;
import app.exceptions.ApiException;
import io.javalin.apibuilder.EndpointGroup;
import io.javalin.http.HttpStatus;
import static io.javalin.apibuilder.ApiBuilder.get;

public class MatchAnalysisRoutes {
    private final MatchAnalysisService service;
    public MatchAnalysisRoutes(MatchAnalysisService service) { this.service = service; }
    public EndpointGroup getRoutes() {
        return () -> {
            get("/match/{matchId}/details", ctx -> ctx.json(service.details(ctx.queryParam("region"), ctx.pathParam("matchId"))), SecurityRoutes.Role.ANYONE);
            get("/account/{puuid}/matches", ctx -> {
                if (ctx.queryParamMap().entrySet().stream().anyMatch(e -> !java.util.Set.of("offset", "limit").contains(e.getKey()) || e.getValue().size() != 1))
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Unknown or repeated match history parameter.");
                ctx.json(service.history(ctx.pathParam("puuid"), integer(ctx.queryParam("offset"), 0), integer(ctx.queryParam("limit"), 20)));
            }, SecurityRoutes.Role.ANYONE);
        };
    }
    private int integer(String value, int fallback) {
        try { return value == null ? fallback : Integer.parseInt(value); }
        catch (NumberFormatException e) { throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid match history pagination."); }
    }
}
