package app.config;

import io.javalin.config.JavalinConfig;

public final class ApiCors {
    private ApiCors() {}

    public static void configure(JavalinConfig config) {
        config.bundledPlugins.enableCors(cors -> cors.addRule(rule -> {
            rule.allowHost("https://summonerstats.com", "https://www.summonerstats.com", "http://localhost:5173");
        }));
    }
}
