package app.daos;

import app.entities.*;
import app.service.*;
import app.support.MatchFixture;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.testcontainers.postgresql.PostgreSQLContainer;
import java.nio.file.*;
import java.sql.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

/** Explicit local benchmark, not a timing-sensitive CI assertion or production load test. */
@EnabledIfSystemProperty(named="summonerstats.performance", matches="true")
class ArchivePerformanceTest {
    @Test void measuresArchiveAtTheConfiguredCollectorCap() throws Exception {
        try (var db = new PostgreSQLContainer("postgres:16.2")) {
            db.start();
            try (var connection = DriverManager.getConnection(db.getJdbcUrl(),db.getUsername(),db.getPassword())) {
                try (var sql = connection.createStatement()) {
                    sql.execute(Files.readString(Path.of("deployment/migrate-match-archive.sql")));
                }
                String seed = """
                        INSERT INTO match_record(match_id,platform_id,queue_id,game_mode,patch,game_creation,game_duration,details)
                        SELECT 'EUN1_'||i,'EUN1',420,'CLASSIC','16.24',1700000000000+i*60000,1800,
                        jsonb_set(jsonb_set(CAST(? AS jsonb),'{metadata,matchId}',to_jsonb('EUN1_'||i)),
                        '{info,gameCreation}',to_jsonb(1700000000000+i*60000))
                        FROM generate_series(1,5000) i
                        """;
                try (var statement = connection.prepareStatement(seed)) {
                    statement.setString(1,MatchFixture.match("EUN1_1").toString()); statement.executeUpdate();
                }
                try (var sql = connection.createStatement()) {
                    sql.execute("""
                            INSERT INTO match_participant(match_id,puuid,participant_id,champion_id,champion_name,team_id,team_position,win,
                            kills,deaths,assists,lane_minions,neutral_minions,gold_earned,damage_to_champions,damage_taken,vision_score,early_surrender)
                            SELECT m.match_id,p->>'puuid',(p->>'participantId')::int,(p->>'championId')::int,p->>'championName',
                            (p->>'teamId')::int,p->>'teamPosition',(p->>'win')::boolean,
                            (p->>'kills')::int,(p->>'deaths')::int,(p->>'assists')::int,
                            (p->>'totalMinionsKilled')::int,(p->>'neutralMinionsKilled')::int,(p->>'goldEarned')::int,
                            (p->>'totalDamageDealtToChampions')::int,(p->>'totalDamageTaken')::int,(p->>'visionScore')::int,false
                            FROM match_record m CROSS JOIN LATERAL jsonb_array_elements(m.details#>'{info,participants}') p
                            """);
                    Path migration = Path.of("deployment/migrate-archive-performance.sql");
                    if (Files.exists(migration)) sql.execute(Files.readString(migration));
                    sql.execute("ANALYZE match_record; ANALYZE match_participant");
                }
            }
            EntityManagerFactory factory = new Configuration().addAnnotatedClass(MatchRecord.class).addAnnotatedClass(MatchParticipant.class)
                    .addAnnotatedClass(MatchBan.class).addAnnotatedClass(Champion.class)
                    .setProperty("hibernate.connection.url",db.getJdbcUrl()).setProperty("hibernate.connection.username",db.getUsername())
                    .setProperty("hibernate.connection.password",db.getPassword()).setProperty("hibernate.hbm2ddl.auto","update").buildSessionFactory();
            try {
                try (var em = factory.createEntityManager()) {
                    em.getTransaction().begin();
                    em.persist(new Champion("Ahri",103,"Ahri","Fox")); em.persist(new Champion("Garen",86,"Garen","Might"));
                    em.getTransaction().commit();
                }
                var service = new StatisticsService(new StatisticsDAO(() -> factory));
                var player = StatisticsFilter.parse(Map.of("limit",List.of("100")),false);
                var champion = StatisticsFilter.parse(Map.of(),true);
                assertEquals(5000,service.player("player-1",player).sample().availableGames());
                assertEquals(1000,service.champion("Ahri",champion).sample().gamesUsed());
                Map<String,Object> report = new LinkedHashMap<>();
                report.put("matches",5000); report.put("participants",50000); report.put("iterations",7);
                report.put("player100Ms",measure(() -> service.player("player-1",player)));
                report.put("champion1000Ms",measure(() -> service.champion("Ahri",champion)));
                try (var connection = DriverManager.getConnection(db.getJdbcUrl(),db.getUsername(),db.getPassword()); var sql = connection.createStatement()) {
                    String eligibility = """
                            m.game_duration>300 AND NOT EXISTS (SELECT 1 FROM match_participant r WHERE r.match_id=m.match_id AND r.early_surrender=true)
                            AND lower(COALESCE(m.details#>>'{info,endOfGameResult}','')) NOT IN ('abort','aborted')
                            """;
                    try (var rows = sql.executeQuery("EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) SELECT m.match_id FROM match_record m WHERE m.queue_id=420 AND "
                            + eligibility + " AND EXISTS(SELECT 1 FROM match_participant p WHERE p.match_id=m.match_id) ORDER BY m.game_creation DESC,m.match_id DESC LIMIT 1000")) {
                        rows.next(); report.put("plan",new ObjectMapper().readTree(rows.getString(1)));
                    }
                    try (var rows = sql.executeQuery("SELECT pg_database_size(current_database())")) {
                        rows.next(); report.put("databaseBytes",rows.getLong(1));
                    }
                }
                var json = new ObjectMapper();
                Files.writeString(Path.of("target/archive-performance.json"),json.writerWithDefaultPrettyPrinter().writeValueAsString(report));
                System.out.println("ARCHIVE_PERFORMANCE player100Ms="+report.get("player100Ms")+" champion1000Ms="+report.get("champion1000Ms"));
            } finally { factory.close(); }
        }
    }
    private Map<String,Double> measure(Runnable action) {
        for (int i=0;i<2;i++) action.run();
        double[] times = new double[7];
        for (int i=0;i<times.length;i++) { long start=System.nanoTime(); action.run(); times[i]=(System.nanoTime()-start)/1000000.0; }
        Arrays.sort(times);
        return Map.of("median",times[times.length/2],"min",times[0],"max",times[times.length-1]);
    }
}
