package app.controllers;

import app.service.StatisticsFilter;
import app.service.StatisticsService;
import io.javalin.http.Context;

public class StatisticsController {
    private final StatisticsService service;
    public StatisticsController() { this(new StatisticsService()); }
    public StatisticsController(StatisticsService service) { this.service = service; }

    public void player(Context ctx) {
        ctx.json(service.player(ctx.pathParam("puuid"), StatisticsFilter.parse(ctx.queryParamMap(), false)));
    }
    public void champion(Context ctx) {
        ctx.json(service.champion(ctx.pathParam("id"), StatisticsFilter.parse(ctx.queryParamMap(), true)));
    }
}
