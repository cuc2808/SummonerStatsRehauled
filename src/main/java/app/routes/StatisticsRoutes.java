package app.routes;

import app.controllers.StatisticsController;
import io.javalin.apibuilder.EndpointGroup;
import static io.javalin.apibuilder.ApiBuilder.get;

/** Added separately to leave existing account and champion response contracts unchanged. */
public class StatisticsRoutes {
    private final StatisticsController controller;
    public StatisticsRoutes(StatisticsController controller) { this.controller = controller; }
    public EndpointGroup getRoutes() {
        return () -> {
            get("/account/{puuid}/statistics", controller::player, SecurityRoutes.Role.ANYONE);
            get("/champion/{id}/statistics", controller::champion, SecurityRoutes.Role.ANYONE);
        };
    }
}
