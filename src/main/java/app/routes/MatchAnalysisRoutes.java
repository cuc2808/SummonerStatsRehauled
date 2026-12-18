package app.routes;

import app.service.MatchAnalysisService;
import io.javalin.apibuilder.EndpointGroup;
import static io.javalin.apibuilder.ApiBuilder.get;

public class MatchAnalysisRoutes {
    private final MatchAnalysisService service;
    public MatchAnalysisRoutes(MatchAnalysisService service) { this.service = service; }
    public EndpointGroup getRoutes() {
        return () -> {
            get("/match/{matchId}/details", ctx -> ctx.json(service.details(ctx.queryParam("region"), ctx.pathParam("matchId"))), SecurityRoutes.Role.ANYONE);
            get("/account/{puuid}/matches", ctx -> {
                ctx.json(service.history(ctx.pathParam("puuid"), app.service.MatchHistoryFilter.parse(ctx.queryParamMap())));
            }, SecurityRoutes.Role.ANYONE);
        };
    }
}
