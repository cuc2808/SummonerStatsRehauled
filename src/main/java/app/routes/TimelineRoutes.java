package app.routes;

import app.service.TimelineService;
import app.exceptions.ApiException;
import io.javalin.apibuilder.EndpointGroup;
import io.javalin.http.HttpStatus;
import static io.javalin.apibuilder.ApiBuilder.get;

public final class TimelineRoutes {
    private final TimelineService service;
    public TimelineRoutes(TimelineService service) { this.service = service; }
    public EndpointGroup getRoutes() {
        return () -> get("/match/{matchId}/timeline", ctx -> {
            if (ctx.queryParamMap().entrySet().stream().anyMatch(e -> !e.getKey().equals("region") || e.getValue().size() != 1))
                throw new ApiException(HttpStatus.BAD_REQUEST, "Only one match region parameter is supported.");
            ctx.json(service.get(ctx.queryParam("region"), ctx.pathParam("matchId")));
        }, SecurityRoutes.Role.ANYONE);
    }
}
