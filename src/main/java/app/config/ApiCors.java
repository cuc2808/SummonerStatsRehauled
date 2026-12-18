package app.config;

import io.javalin.config.JavalinConfig;
import java.net.URI;
import java.util.*;

public final class ApiCors {
    private ApiCors() {}

    public static void configure(JavalinConfig config) {
        configure(config, System.getenv("CORS_EXTRA_ORIGINS"));
    }

    /** Exact opt-in origins for isolated staging; production defaults remain unchanged. */
    static void configure(JavalinConfig config, String extraOrigins) {
        List<String> origins = new ArrayList<>(List.of("https://summonerstats.com", "https://www.summonerstats.com", "http://localhost:5173"));
        if (extraOrigins != null && !extraOrigins.isBlank()) {
            for (String value : extraOrigins.split(",", -1)) {
                String origin = value.strip().replaceAll("/$", "");
                URI uri = URI.create(origin);
                if (!("https".equals(uri.getScheme()) || "http".equals(uri.getScheme())) || uri.getHost() == null
                        || origin.contains("*") || uri.getRawUserInfo() != null || !uri.getRawPath().isEmpty()
                        || uri.getRawQuery() != null || uri.getRawFragment() != null || uri.getPort() > 65535 || uri.getPort() == 0)
                    throw new IllegalArgumentException("CORS_EXTRA_ORIGINS must contain exact HTTP(S) origins without paths or wildcards.");
                origins.add(origin);
            }
        }
        config.bundledPlugins.enableCors(cors -> cors.addRule(rule -> {
            rule.allowHost(origins.getFirst(), origins.stream().skip(1).toArray(String[]::new));
        }));
    }
}
