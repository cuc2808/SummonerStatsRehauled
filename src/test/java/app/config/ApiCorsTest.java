package app.config;

import io.javalin.Javalin;
import org.junit.jupiter.api.Test;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;

class ApiCorsTest {
    @Test void defaultsAndExplicitStagingOriginWorkWithoutOpeningOtherOrigins() {
        var app = Javalin.create(c -> ApiCors.configure(c,"http://127.0.0.1:5189"));
        app.get("/probe", ctx -> ctx.result("ok")); app.start(0);
        try {
            for (String origin : new String[]{"https://summonerstats.com","https://www.summonerstats.com","http://localhost:5173","http://127.0.0.1:5189"})
                given().port(app.port()).header("Origin",origin).get("/probe").then().statusCode(200).header("Access-Control-Allow-Origin",equalTo(origin));
            given().port(app.port()).header("Origin","https://untrusted.invalid").get("/probe").then().statusCode(400).header("Access-Control-Allow-Origin",nullValue());
        } finally { app.stop(); }
    }
    @Test void rejectsWildcardCredentialsAndPathsInsteadOfBroadeningThePolicy() {
        for (String origin : new String[]{"*","https://*.example.com","https://name:password@example.com","https://example.com/path","http://localhost:99999","https://example.com?query=x"})
            assertThrows(IllegalArgumentException.class, () -> Javalin.create(c -> ApiCors.configure(c,origin)));
    }
}
