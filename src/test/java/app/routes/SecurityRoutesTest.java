package app.routes;

import app.config.ExceptionHandlers;
import app.config.ApiCors;
import app.config.HibernateConfig;
import app.daos.UserDAO;
import app.daos.UserProfileDAO;
import app.daos.SplashPreferenceDAO;
import app.controllers.UserProfileController;
import app.controllers.SplashPreferenceController;
import app.dtos.UserDTO;
import app.entities.Role;
import app.entities.User;
import app.entities.ChampionSkin;
import app.entities.account.AccountIdentity;
import app.security.SecurityController;
import app.security.SecurityMessages;
import app.security.TokenSecurity;
import io.javalin.Javalin;
import io.javalin.http.ContentType;
import io.javalin.http.HttpStatus;
import io.restassured.RestAssured;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.util.Set;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;

class SecurityRoutesTest {
    private static final String ISSUER = "security-test";
    private static final String SECRET_KEY = "test-only-secret-key-at-least-32-bytes";
    private static final PostgreSQLContainer database = new PostgreSQLContainer("postgres:16.2");
    private static Javalin app;
    private static EntityManagerFactory previousEmf;
    private static EntityManagerFactory testEmf;

    @BeforeAll
    static void setUp() {
        // Keep registration and login tests separate from the application database.
        previousEmf = HibernateConfig.emf;
        database.start();
        testEmf = new Configuration()
                .addAnnotatedClass(User.class)
                .addAnnotatedClass(Role.class)
                .addAnnotatedClass(AccountIdentity.class)
                .addAnnotatedClass(ChampionSkin.class)
                .setProperty("hibernate.connection.driver_class", "org.postgresql.Driver")
                .setProperty("hibernate.connection.url", database.getJdbcUrl())
                .setProperty("hibernate.connection.username", database.getUsername())
                .setProperty("hibernate.connection.password", database.getPassword())
                .setProperty("hibernate.hbm2ddl.auto", "create-drop")
                .buildSessionFactory();
        HibernateConfig.emf = testEmf;

        SecurityController controller = new SecurityController(new UserDAO(), ISSUER, 3600000, SECRET_KEY);
        SecurityRoutes routes = new SecurityRoutes(controller);
        app = Javalin.create(config -> {
            ApiCors.configure(config);
            config.router.apiBuilder(routes.getSecurityRoutes());
            config.router.apiBuilder(routes.getSecuredRoutes());
            config.router.apiBuilder(new UserProfileRoutes(new UserProfileController(new UserProfileDAO(testEmf))).getRoutes());
            config.router.apiBuilder(new SplashPreferenceRoutes(new SplashPreferenceController(new SplashPreferenceDAO(testEmf))).getRoutes());
        });
        ExceptionHandlers.register(app);
        app.beforeMatched(controller::authenticate);
        app.beforeMatched(controller::authorize);
        app.start(0);

        RestAssured.baseURI = "http://localhost";
        RestAssured.port = app.port();
    }

    @AfterAll
    static void tearDown() {
        if (app != null) {
            app.stop();
        }
        if (testEmf != null) {
            testEmf.close();
        }
        HibernateConfig.emf = previousEmf;
        database.stop();
        RestAssured.reset();
    }

    private static void ensureAdminRole() {
        try (var em = testEmf.createEntityManager()) {
            if (em.createQuery("SELECT count(r) FROM Role r WHERE r.role = 'ADMIN'", Long.class).getSingleResult() == 0)
                new UserDAO().createRole("ADMIN");
        }
    }

    @Test
    void adminDeletionChecksCurrentRoleConfirmationAndPreservesSharedData() throws Exception {
        ensureAdminRole();
        var dao = new UserDAO();
        var actor = dao.createUser("deletion-admin", "test-password");
        var target = dao.createUser("deletion-target", "test-password");
        dao.addUserRole(actor.getUsername(), "ADMIN");
        try (var em = testEmf.createEntityManager()) {
            em.getTransaction().begin();
            em.persist(new AccountIdentity("deletion-shared-riot", "SharedPlayer", "TEST", "euw1"));
            em.find(User.class, target.getId()).getTrackedAccounts().add(new app.entities.TrackedAccount("SharedPlayer", "TEST", "euw1"));
            em.getTransaction().commit();
        }
        String token = new TokenSecurity().createToken(new UserDTO(actor.getUsername(), Set.of("USER", "ADMIN")), ISSUER, 3600000, SECRET_KEY);
        String normal = new TokenSecurity().createToken(new UserDTO(target.getUsername(), Set.of("USER")), ISSUER, 3600000, SECRET_KEY);
        String path = "/admin/users/" + target.getId();
        given().header("Authorization", "Bearer " + token).get("/admin/session").then().statusCode(200).body("username", equalTo(actor.getUsername()));
        given().contentType(ContentType.JSON).body("{\"username\":\"deletion-target\"}").delete(path).then().statusCode(401);
        given().header("Authorization", "Bearer " + normal).contentType(ContentType.JSON).body("{\"username\":\"deletion-target\"}").delete(path).then().statusCode(403);
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON).body("{\"username\":\"wrong\"}").delete(path).then().statusCode(400);
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON).body("{\"username\":\"deletion-admin\"}").delete("/admin/users/" + actor.getId()).then().statusCode(409);
        try (var em = testEmf.createEntityManager()) {
            em.getTransaction().begin(); em.find(User.class, actor.getId()).removeRole("ADMIN"); em.getTransaction().commit();
        }
        given().header("Authorization", "Bearer " + token).get("/admin/session").then().statusCode(403);
        given().header("Authorization", "Bearer " + token).get("/admin/users").then().statusCode(403);
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON).body("{\"username\":\"deletion-target\"}").delete(path).then().statusCode(403);
        dao.addUserRole(actor.getUsername(), "ADMIN");
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON).body("{\"username\":\"deletion-target\"}").delete(path).then().statusCode(204);
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON).body("{\"username\":\"deletion-target\"}").delete(path).then().statusCode(404);
        try (var em = testEmf.createEntityManager()) {
            org.junit.jupiter.api.Assertions.assertNull(em.find(User.class, target.getId()));
            org.junit.jupiter.api.Assertions.assertEquals(0L, ((Number) em.createNativeQuery("SELECT count(*) FROM user_tracked_accounts WHERE user_id = " + target.getId(), Long.class).getSingleResult()).longValue());
            org.junit.jupiter.api.Assertions.assertEquals(1L, em.createQuery("SELECT count(a) FROM AccountIdentity a WHERE a.puuid = 'deletion-shared-riot'", Long.class).getSingleResult());
        }
    }

    @Test
    void registrationRestoresSessionAndAdminListingIsProtectedAndSanitized() {
        var registered = given().contentType(ContentType.JSON).body("{\"username\":\"session-test\",\"password\":\"test-password\"}")
                .post("/auth/register").then().statusCode(200).extract().response();
        String token = registered.jsonPath().getString("token");
        String cookie = registered.getHeader("Set-Cookie").split(";", 2)[0].split("=", 2)[1];
        org.junit.jupiter.api.Assertions.assertTrue(registered.getHeader("Set-Cookie").contains("HttpOnly; SameSite=Strict"));
        given().cookie("summonerstats_session", cookie).post("/auth/refresh").then().statusCode(200).body("username", equalTo("session-test"));
        given().post("/auth/refresh").then().statusCode(401);
        given().header("Authorization", "Bearer " + cookie).get("/protected/user_demo").then().statusCode(401);
        given().get("/admin/users").then().statusCode(401);
        given().header("Authorization", "Bearer " + token).get("/admin/users").then().statusCode(403);
        ensureAdminRole();
        new UserDAO().addUserRole("session-test", "ADMIN");
        String admin = given().contentType(ContentType.JSON).body("{\"username\":\"session-test\",\"password\":\"test-password\"}")
                .post("/auth/login").then().statusCode(200).extract().path("token");
        var result = given().header("Authorization", "Bearer " + admin).queryParam("limit", 1).get("/admin/users")
                .then().statusCode(200).body("users.size()", equalTo(1)).extract().asString();
        org.junit.jupiter.api.Assertions.assertFalse(result.contains("password"));
        org.junit.jupiter.api.Assertions.assertFalse(result.contains("trackedAccounts"));
        given().header("Authorization", "Bearer " + admin).queryParam("limit", 101).get("/admin/users").then().statusCode(400);
        given().post("/auth/logout").then().statusCode(204).header("Set-Cookie", containsString("Max-Age=0"));
    }

    @Test
    void browserProfileSavesReturnSuccessWithTheUpdatedData() {
        try (var em = testEmf.createEntityManager()) {
            em.getTransaction().begin();
            em.persist(new AccountIdentity("browser-main-puuid", "BrowserPlayer", "TEST", "eun1"));
            em.getTransaction().commit();
        }
        int index = 0;
        for (String origin : new String[]{"https://summonerstats.com", "https://www.summonerstats.com", "http://localhost:5173"}) {
            String token = given().contentType(ContentType.JSON)
                    .body(new UserDTO("browser-profile-owner-" + index++, "test-password"))
                    .post("/auth/register").then().statusCode(200).extract().path("token");

            given().header("Origin", origin).header("Authorization", "Bearer " + token)
                    .contentType(ContentType.JSON).body("{\"puuid\":\"browser-main-puuid\"}")
                    .put("/user/me/main-account").then().statusCode(200)
                    .header("Access-Control-Allow-Origin", equalTo(origin))
                    .body("mainAccountPuuid", equalTo("browser-main-puuid"))
                    .body("mainAccount.region", equalTo("eun1"));
            given().header("Origin", origin).header("Authorization", "Bearer " + token)
                    .contentType(ContentType.JSON)
                    .body("{\"gameName\":\"BrowserPlayer\",\"tagLine\":\"TEST\",\"region\":\"EUN1\"}")
                    .post("/user/me/tracked-accounts").then().statusCode(200)
                    .body("size()", equalTo(1)).body("[0].region", equalTo("eun1"));
            given().header("Origin", origin).header("Authorization", "Bearer " + token)
                    .contentType(ContentType.JSON).body("{\"displayName\":\"Saved profile\",\"profilePicId\":\"29\"}")
                    .put("/user/me").then().statusCode(200).body("displayName", equalTo("Saved profile"));
            given().header("Origin", origin).header("Authorization", "Bearer " + token)
                    .get("/user/me").then().statusCode(200)
                    .body("displayName", equalTo("Saved profile"))
                    .body("mainAccountPuuid", equalTo("browser-main-puuid"))
                    .body("trackedAccounts.size()", equalTo(1));
        }
        given().header("Origin", "https://summonerstats.com").contentType(ContentType.JSON)
                .body("{\"puuid\":\"browser-main-puuid\"}").put("/user/me/main-account").then().statusCode(401);
    }

    @Test
    void mainAndTrackedAccountsAreSavedForTheAuthenticatedUser() {
        try (var em = testEmf.createEntityManager()) {
            em.getTransaction().begin();
            em.persist(new AccountIdentity("main-puuid", "Name", "123", "eun1"));
            em.getTransaction().commit();
        }
        String token = given().contentType(ContentType.JSON)
                .body(new UserDTO("account-owner", "test-password"))
                .post("/auth/register").then().statusCode(200).extract().path("token");
        String otherToken = given().contentType(ContentType.JSON)
                .body(new UserDTO("other-account-owner", "test-password"))
                .post("/auth/register").then().statusCode(200).extract().path("token");

        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"puuid\":\"main-puuid\"}").put("/user/me/main-account").then()
                .statusCode(200).body("mainAccountPuuid", equalTo("main-puuid"))
                .body("mainAccount.gameName", equalTo("Name")).body("mainAccount.region", equalTo("eun1"));
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"puuid\":\"unknown\"}").put("/user/me/main-account").then().statusCode(404);
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"puuid\":\" \"}").put("/user/me/main-account").then().statusCode(400);

        for (int i = 0; i < 2; i++) {
            given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                    .body("{\"gameName\":\"Name\",\"tagLine\":\"123\",\"region\":\"EUN1\"}")
                    .post("/user/me/tracked-accounts").then().statusCode(200)
                    .body("size()", equalTo(1)).body("[0].region", equalTo("eun1"));
        }
        given().header("Authorization", "Bearer " + token).get("/user/me").then()
                .statusCode(200).body("mainAccountPuuid", equalTo("main-puuid"))
                .body("trackedAccounts.size()", equalTo(1));
        given().header("Authorization", "Bearer " + otherToken).get("/user/me").then()
                .statusCode(200).body("mainAccount", nullValue()).body("trackedAccounts.size()", equalTo(0));
        given().contentType(ContentType.JSON).body("{\"puuid\":\"main-puuid\"}")
                .put("/user/me/main-account").then().statusCode(401);
        given().header("Authorization", "Bearer " + token).delete("/user/me/main-account").then()
                .statusCode(200).body("mainAccountPuuid", nullValue()).body("trackedAccounts.size()", equalTo(1));
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"puuid\":\"main-puuid\"}").put("/user/me/main-account").then()
                .statusCode(200).body("mainAccountPuuid", equalTo("main-puuid"));
        given().delete("/user/me/main-account").then().statusCode(401);
    }

    @Test
    void mainAccountSplashIsIndependentAndRemainsAfterAccountRemoval() {
        try (var em = testEmf.createEntityManager()) {
            em.getTransaction().begin();
            em.persist(new ChampionSkin("103000", "Ahri", "Ahri", 0));
            em.persist(new ChampionSkin("103001", "Ahri", "Midnight Ahri", 1));
            em.persist(new AccountIdentity("splash-puuid", "Splash", "123", "eun1"));
            em.getTransaction().commit();
        }
        String token = given().contentType(ContentType.JSON)
                .body(new UserDTO("splash-owner", "test-password"))
                .post("/auth/register").then().statusCode(200).extract().path("token");
        String otherToken = given().contentType(ContentType.JSON)
                .body(new UserDTO("other-splash-owner", "test-password"))
                .post("/auth/register").then().statusCode(200).extract().path("token");

        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"puuid\":\"splash-puuid\"}").put("/user/me/main-account").then().statusCode(200);
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"skinId\":\"103000\"}").put("/user/me/splash").then().statusCode(200);
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"skinId\":\"103001\"}").put("/user/me/main-account/splash").then()
                .statusCode(200).body("skin.id", equalTo("103001"));
        given().header("Authorization", "Bearer " + token).get("/user/me/splash").then()
                .statusCode(200).body("skin.id", equalTo("103000"));
        given().header("Authorization", "Bearer " + otherToken).get("/user/me/main-account/splash").then()
                .statusCode(200).body("skin", nullValue());
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"skinId\":\"unknown\"}").put("/user/me/main-account/splash").then().statusCode(404);
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"skinId\":\" \"}").put("/user/me/main-account/splash").then().statusCode(400);
        given().header("Authorization", "Bearer " + token).delete("/user/me/main-account").then().statusCode(200);
        given().header("Authorization", "Bearer " + token).get("/user/me/main-account/splash").then()
                .statusCode(200).body("skin.id", equalTo("103001"));
        given().header("Authorization", "Bearer " + token).delete("/user/me/main-account/splash").then()
                .statusCode(200).body("skin", nullValue());
        given().header("Authorization", "Bearer " + token).get("/user/me/splash").then()
                .statusCode(200).body("skin.id", equalTo("103000"));
        given().get("/user/me/main-account/splash").then().statusCode(401);
    }

    @Test
    void profileChangesArePersistedForTheAuthenticatedUser() {
        String token = given().contentType(ContentType.JSON)
                .body(new UserDTO("profile-user", "test-password"))
                .post("/auth/register").then().statusCode(200).extract().path("token");
        String otherToken = given().contentType(ContentType.JSON)
                .body(new UserDTO("other-profile-user", "test-password"))
                .post("/auth/register").then().statusCode(200).extract().path("token");

        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"displayName\":\"  My name  \",\"profilePicId\":\"29\"}")
                .put("/user/me").then().statusCode(200)
                .body("displayName", equalTo("My name")).body("profilePicId", equalTo("29"));

        given().header("Authorization", "Bearer " + token).get("/user/me").then()
                .statusCode(200).body("displayName", equalTo("My name")).body("profilePicId", equalTo("29"));
        given().header("Authorization", "Bearer " + otherToken).get("/user/me").then()
                .statusCode(200).body("displayName", nullValue()).body("profilePicId", nullValue());

        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"displayName\":\"  \",\"profilePicId\":\"29\"}")
                .put("/user/me").then().statusCode(400);
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"displayName\":\"" + "a".repeat(33) + "\",\"profilePicId\":\"29\"}")
                .put("/user/me").then().statusCode(400);
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"displayName\":\"valid\",\"profilePicId\":\"invalid\"}")
                .put("/user/me").then().statusCode(400);
        given().header("Authorization", "Bearer " + token).get("/user/me").then()
                .statusCode(200).body("displayName", equalTo("My name")).body("profilePicId", equalTo("29"));
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"displayName\":\"New name\",\"profilePicId\":null}")
                .put("/user/me").then().statusCode(200).body("profilePicId", nullValue());
        given().get("/user/me").then().statusCode(401);
    }

    @Test
    void registerLoginAndCheckUserRole() {
        UserDTO credentials = new UserDTO("security-user", "test-password");

        given()
                .contentType(ContentType.JSON)
                .body(credentials)
                .when()
                .post("/auth/register")
                .then()
                .statusCode(HttpStatus.OK.getCode())
                .body("username", equalTo("security-user"))
                .body("token", not(emptyOrNullString()));

        String token = given()
                .contentType(ContentType.JSON)
                .body(credentials)
                .when()
                .post("/auth/login")
                .then()
                .statusCode(HttpStatus.OK.getCode())
                .extract().path("token");

        given()
                .header("Authorization", "Bearer " + token)
                .when()
                .get("/auth/verify")
                .then()
                .statusCode(HttpStatus.OK.getCode())
                .body("username", equalTo("security-user"))
                .body("roles", hasItem("USER"));

        given()
                .header("Authorization", "Bearer " + token)
                .when()
                .get("/protected/user_demo")
                .then()
                .statusCode(HttpStatus.OK.getCode());

        given()
                .header("Authorization", "Bearer " + token)
                .when()
                .get("/protected/admin_demo")
                .then()
                .statusCode(HttpStatus.FORBIDDEN.getCode())
                .body("status", equalTo(HttpStatus.FORBIDDEN.getCode()));
    }

    @Test
    void unknownUserAndWrongPasswordReturnUnauthorized() {
        given()
                .contentType(ContentType.JSON)
                .body(new UserDTO("unknown-user", "test-password"))
                .when()
                .post("/auth/login")
                .then()
                .statusCode(HttpStatus.UNAUTHORIZED.getCode())
                .body("message", equalTo(SecurityMessages.UNAUTHORIZED_LOGIN));

        given()
                .contentType(ContentType.JSON)
                .body(new UserDTO("password-user", "correct-password"))
                .when()
                .post("/auth/register")
                .then()
                .statusCode(HttpStatus.OK.getCode());

        given()
                .contentType(ContentType.JSON)
                .body(new UserDTO("password-user", "wrong-password"))
                .when()
                .post("/auth/login")
                .then()
                .statusCode(HttpStatus.UNAUTHORIZED.getCode())
                .body("message", equalTo(SecurityMessages.UNAUTHORIZED_LOGIN));
    }

    @Test
    void malformedHeaderAndInvalidTokensReturnUnauthorized() throws Exception {
        given()
                .header("Authorization", "Bearer")
                .when()
                .get("/protected/user_demo")
                .then()
                .statusCode(HttpStatus.UNAUTHORIZED.getCode())
                .body("message", equalTo(SecurityMessages.MALFORMED_HEADER));

        TokenSecurity tokens = new TokenSecurity();
        UserDTO user = new UserDTO("token-user", Set.of("USER"));
        String wrongSignature = tokens.createToken(user, ISSUER, 3600000,
                "another-test-secret-key-at-least-32-bytes");

        given()
                .header("Authorization", "Bearer " + wrongSignature)
                .when()
                .get("/protected/user_demo")
                .then()
                .statusCode(HttpStatus.UNAUTHORIZED.getCode())
                .body("message", equalTo(SecurityMessages.INVALID_TOKEN));

        String expiredToken = tokens.createToken(user, ISSUER, -1000, SECRET_KEY);

        given()
                .header("Authorization", "Bearer " + expiredToken)
                .when()
                .get("/protected/user_demo")
                .then()
                .statusCode(HttpStatus.UNAUTHORIZED.getCode())
                .body("message", equalTo(SecurityMessages.INVALID_TOKEN));

        String wrongIssuer = tokens.createToken(user, "another-issuer", 3600000, SECRET_KEY);

        given()
                .header("Authorization", "Bearer " + wrongIssuer)
                .when()
                .get("/protected/user_demo")
                .then()
                .statusCode(HttpStatus.UNAUTHORIZED.getCode())
                .body("message", equalTo(SecurityMessages.INVALID_TOKEN));
    }
}
