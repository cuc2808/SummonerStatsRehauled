package app.daos;

import app.entities.*;
import app.mappers.MatchDocument;
import app.service.*;
import app.support.MatchFixture;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.*;
import org.testcontainers.postgresql.PostgreSQLContainer;
import java.nio.file.*;
import java.sql.DriverManager;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class CollectionDAOTest {
    private static final PostgreSQLContainer database=new PostgreSQLContainer("postgres:16.2");
    private static EntityManagerFactory factory;
    @BeforeAll static void start() throws Exception {
        database.start();
        try (var connection=DriverManager.getConnection(database.getJdbcUrl(),database.getUsername(),database.getPassword());
             var sql=connection.createStatement()) {
            sql.execute(Files.readString(Path.of("deployment/migrate-match-archive.sql")));
            String migration=Files.readString(Path.of("deployment/migrate-match-collection.sql"));
            sql.execute(migration); sql.execute(migration);
        }
        factory=new Configuration().addAnnotatedClass(MatchRecord.class).addAnnotatedClass(MatchParticipant.class).addAnnotatedClass(MatchBan.class)
                .setProperty("hibernate.connection.url",database.getJdbcUrl())
                .setProperty("hibernate.connection.username",database.getUsername())
                .setProperty("hibernate.connection.password",database.getPassword())
                .setProperty("hibernate.hbm2ddl.auto","validate").buildSessionFactory();
    }
    @AfterAll static void stop() { if (factory!=null) factory.close(); database.stop(); }
    @Test void migrationCheckpointAndProvenanceAreRepeatableWithoutTouchingMatchData() throws Exception {
        CollectionDAO store=new CollectionDAO(() -> factory);
        var state=store.load(); assertEquals(0,state.turn);
        state.turn=7;
        state.seed=new CollectionState.Seed("EUN1","player-1","LEAGUE","GOLD","II",1700003600000L);
        state.pending=new ArrayList<>(List.of("EUN1_123")); state.idsLoaded=true;
        state.offsets.put("EUN1:GOLD:II",12); state.cooldownUntil=1700004200000L;
        store.checkpoint(state); store.checkpoint(state);
        var restored=store.load();
        assertEquals(7,restored.turn); assertEquals(state.seed,restored.seed);
        assertEquals(state.pending,restored.pending); assertEquals(state.offsets,restored.offsets);
        assertEquals(state.cooldownUntil,restored.cooldownUntil);
        var config=CollectionConfig.from(Map.of());
        assertFalse(store.full(config)); assertFalse(store.exists("EUN1_123"));
        var document=MatchDocument.from("EUN1_123",MatchFixture.match("EUN1_123"));
        store.save(document); store.save(document);
        assertTrue(store.exists("EUN1_123"));
        assertEquals("player-1",store.participant("EUN1",0));
        assertNull(store.participant("EUW1",0)); assertNull(store.participant("EUN1",10));
        store.provenance("EUN1_123",state.seed);
        store.provenance("EUN1_123",new CollectionState.Seed("EUN1","player-2","ARCHIVE_PARTICIPANT",null,null,1700003600000L));
        try (var connection=DriverManager.getConnection(database.getJdbcUrl(),database.getUsername(),database.getPassword());
             var sql=connection.createStatement()) {
            sql.execute(Files.readString(Path.of("deployment/migrate-match-collection.sql")));
            try (var rows=sql.executeQuery("SELECT source,observed_tier,(SELECT count(*) FROM match_record) FROM collection_match_source")) {
                assertTrue(rows.next()); assertEquals("LEAGUE",rows.getString(1)); assertEquals("GOLD",rows.getString(2));
                assertEquals(1,rows.getInt(3)); assertFalse(rows.next());
            }
        }
        var json=new com.fasterxml.jackson.databind.ObjectMapper();
        assertEquals(json.readTree(document.record().getDetailsJson()),json.readTree(new MatchRecordDAO(() -> factory).findJson("EUN1_123")));
        store.save(MatchDocument.from("EUN1_124",MatchFixture.match("EUN1_124")));
        store.provenance("EUN1_124",new CollectionState.Seed("EUN1","player-2","ARCHIVE_PARTICIPANT",null,null,1700003600000L));
        var capped=new CollectionConfig(true,config.platforms(),config.tiers(),8,3,45,7,300,1,1073741824,"");
        assertTrue(store.full(capped));
        var bytes=new CollectionConfig(true,config.platforms(),config.tiers(),8,3,45,7,300,5000,1048576,"");
        assertTrue(store.full(bytes));
    }
}
