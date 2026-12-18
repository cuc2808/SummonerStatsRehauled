package app.config;

import app.controllers.AccountController;
import app.controllers.ChampionController;
import app.controllers.MatchController;
import app.daos.UserDAO;
import app.routes.AccountRoutes;
import app.routes.ChampionRoutes;
import app.routes.MatchRoutes;
import app.routes.SecurityRoutes;
import app.routes.SplashPreferenceRoutes;
import app.controllers.SplashPreferenceController;
import app.daos.SplashPreferenceDAO;
import app.daos.UserProfileDAO;
import app.controllers.UserProfileController;
import app.routes.UserProfileRoutes;
import app.security.SecurityController;
import app.utils.Utils;
import io.javalin.Javalin;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
public class ApplicationConfig {

    public void appStart() {
        UserDAO userDAO = new UserDAO();

        boolean deployed = System.getenv("DEPLOYED") != null;
        String issuer = deployed ? System.getenv("ISSUER") : Utils.getPropertyValue("ISSUER", "config.properties");
        String expiration = deployed ? System.getenv("TOKEN_EXPIRE_TIME") : Utils.getPropertyValue("TOKEN_EXPIRE_TIME", "config.properties");
        int expireTimeInMillis = Integer.parseInt(expiration);
        String secretKey = deployed ? System.getenv("SECRET_KEY") : Utils.getPropertyValue("SECRET_KEY", "config.properties");
        SecurityController securityController = new SecurityController(userDAO, issuer, expireTimeInMillis, secretKey);
        AccountController accountController = new AccountController();
        MatchController matchController = new MatchController();
        ChampionController championController = new ChampionController();

        SecurityRoutes securityRoutes = new SecurityRoutes(securityController);
        AccountRoutes accountRoutes = new AccountRoutes(accountController);
        MatchRoutes matchRoutes = new MatchRoutes(matchController);
        ChampionRoutes championRoutes = new ChampionRoutes(championController);
        SplashPreferenceRoutes splashRoutes = new SplashPreferenceRoutes(new SplashPreferenceController(
                new SplashPreferenceDAO(HibernateConfig.getEntityManagerFactory())));
        UserProfileRoutes userProfileRoutes = new UserProfileRoutes(new UserProfileController(
                new UserProfileDAO(HibernateConfig.getEntityManagerFactory())));


        var collector = new app.service.CollectionScheduler();
        Javalin app = Javalin.create(config -> {
            config.events.serverStarted(collector::start);
            config.events.serverStopping(collector::close);
            config.router.apiBuilder(securityRoutes.getSecurityRoutes());
            config.router.apiBuilder(securityRoutes.getSecuredRoutes());
            config.router.apiBuilder(accountRoutes.getAccountRoutes());
            config.router.apiBuilder(matchRoutes.getAccountRoutes());
            config.router.apiBuilder(new app.routes.MatchAnalysisRoutes(new app.service.MatchAnalysisService()).getRoutes());
            config.router.apiBuilder(new app.routes.TimelineRoutes(new app.service.TimelineService()).getRoutes());
            config.router.apiBuilder(championRoutes.getChampionRoutes());
            config.router.apiBuilder(new app.routes.StatisticsRoutes(new app.controllers.StatisticsController()).getRoutes());
            config.router.apiBuilder(splashRoutes.getRoutes());
            config.router.apiBuilder(userProfileRoutes.getRoutes());
            ApiCors.configure(config);
        });
        ExceptionHandlers.register(app);
        app.beforeMatched(securityController::authenticate); // check if there is a valid token in the header
        app.beforeMatched(securityController::authorize); // check if the user has the required role


        app.start(7070);
    }
}
