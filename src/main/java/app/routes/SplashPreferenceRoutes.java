package app.routes;

import app.controllers.SplashPreferenceController;
import io.javalin.apibuilder.EndpointGroup;
import static io.javalin.apibuilder.ApiBuilder.*;

public class SplashPreferenceRoutes {
    private final SplashPreferenceController controller;
    public SplashPreferenceRoutes(SplashPreferenceController controller) { this.controller = controller; }

    public EndpointGroup getRoutes() {
        return () -> {
            path("/user/me/splash", () -> {
                get(controller::get, SecurityRoutes.Role.USER, SecurityRoutes.Role.ADMIN);
                put(controller::set, SecurityRoutes.Role.USER, SecurityRoutes.Role.ADMIN);
                delete(controller::clear, SecurityRoutes.Role.USER, SecurityRoutes.Role.ADMIN);
            });
            path("/user/me/main-account/splash", () -> {
                get(controller::getMainAccountSplash, SecurityRoutes.Role.USER, SecurityRoutes.Role.ADMIN);
                put(controller::setMainAccountSplash, SecurityRoutes.Role.USER, SecurityRoutes.Role.ADMIN);
                delete(controller::clearMainAccountSplash, SecurityRoutes.Role.USER, SecurityRoutes.Role.ADMIN);
            });
        };
    }
}
