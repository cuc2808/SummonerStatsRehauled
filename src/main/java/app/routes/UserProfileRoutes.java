package app.routes;

import app.controllers.UserProfileController;
import io.javalin.apibuilder.EndpointGroup;
import static io.javalin.apibuilder.ApiBuilder.*;
import static app.routes.SecurityRoutes.Role.*;

public class UserProfileRoutes {
    private final UserProfileController controller;
    public UserProfileRoutes(UserProfileController controller) { this.controller = controller; }
    public EndpointGroup getRoutes() {
        return () -> path("/user/me", () -> {
            get(controller::get, USER, ADMIN);
            put(controller::update, USER, ADMIN);
            put("/main-account", controller::setMainAccount, USER, ADMIN);
            delete("/main-account", controller::clearMainAccount, USER, ADMIN);
            get("/tracked-accounts", controller::getTrackedAccounts, USER, ADMIN);
            post("/tracked-accounts", controller::track, USER, ADMIN);
            delete("/tracked-accounts", controller::untrack, USER, ADMIN);
            get("/profile-picture", controller::getProfilePic, USER, ADMIN);
            put("/profile-picture", controller::setProfilePic, USER, ADMIN);
            delete("/profile-picture", controller::clearProfilePic, USER, ADMIN);
        });
    }
}
