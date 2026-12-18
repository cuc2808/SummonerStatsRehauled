package app.config;

import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;
import java.nio.file.*;
import java.sql.*;
import static org.junit.jupiter.api.Assertions.*;

/** Rehearses the complete SQL chain and a real pg_dump/pg_restore on disposable data. */
class DeploymentMigrationTest {
    @Test void upgradesTwicePreservesLegacyDataAndRestoresThePreUpgradeBackup() throws Exception {
        try (var db = new PostgreSQLContainer("postgres:16.2")) {
            db.start();
            try (var connection = DriverManager.getConnection(db.getJdbcUrl(),db.getUsername(),db.getPassword()); var sql = connection.createStatement()) {
                sql.execute("""
                        CREATE TABLE users(id bigint PRIMARY KEY,username text,password text,trackedaccounts varchar(255)[]);
                        CREATE TABLE accountidentity(id varchar(255) PRIMARY KEY,puuid varchar(255) UNIQUE,gamename text,tagline text,region text);
                        CREATE TABLE user_tracked_accounts(user_id bigint REFERENCES users(id),account_order int,gamename text,tagline text,region text,PRIMARY KEY(user_id,account_order));
                        CREATE TABLE matchpreview(matchid varchar(255) PRIMARY KEY,puuid varchar(255) NOT NULL,championid text,kills int);
                        INSERT INTO users VALUES (1,'migration-test-user','synthetic-password-hash',ARRAY['p1','p2']);
                        INSERT INTO accountidentity VALUES ('a1','p1','First','TAG','eun1'),('a2','p2','Second','TAG','euw1');
                        INSERT INTO matchpreview VALUES ('EUN1_1','p1','Ahri',7);
                        """);
                assertEquals(0,db.execInContainer("pg_dump","-U",db.getUsername(),"-d",db.getDatabaseName(),"-Fc","-f","/tmp/before.dump").getExitCode());
                assertEquals(0,db.execInContainer("createdb","-U",db.getUsername(),"restore_check").getExitCode());
                assertEquals(0,db.execInContainer("pg_restore","-U",db.getUsername(),"-d","restore_check","--exit-on-error","/tmp/before.dump").getExitCode());
                for (int pass=0;pass<2;pass++) {
                    for (String file : new String[]{"migrate-match-preview-key.sql","migrate-tracked-accounts.sql","migrate-match-archive.sql",
                            "migrate-match-collection.sql","migrate-match-timeline.sql","migrate-archive-performance.sql"})
                        sql.execute(Files.readString(Path.of("deployment",file)));
                }
                try (var rows=sql.executeQuery("SELECT username,password,cardinality(trackedaccounts) FROM users")) {
                    assertTrue(rows.next()); assertEquals("migration-test-user",rows.getString(1));
                    assertEquals("synthetic-password-hash",rows.getString(2)); assertEquals(2,rows.getInt(3));
                }
                try (var rows=sql.executeQuery("SELECT gamename FROM user_tracked_accounts ORDER BY account_order")) {
                    assertTrue(rows.next()); assertEquals("First",rows.getString(1));
                    assertTrue(rows.next()); assertEquals("Second",rows.getString(1)); assertFalse(rows.next());
                }
                try (var rows=sql.executeQuery("SELECT championid,kills FROM matchpreview")) {
                    assertTrue(rows.next()); assertEquals("Ahri",rows.getString(1)); assertEquals(7,rows.getInt(2));
                }
                sql.execute("INSERT INTO matchpreview VALUES ('EUN1_1','p2','Garen',3)");
                try (var rows=sql.executeQuery("SELECT count(*) FROM pg_indexes WHERE indexname IN ('match_record_eligible_order_idx','match_participant_remake_idx')")) {
                    assertTrue(rows.next()); assertEquals(2,rows.getInt(1));
                }
                assertEquals("1|synthetic-password-hash|2",db.execInContainer("psql","-At","-U",db.getUsername(),"-d","restore_check","-c",
                        "SELECT id,password,cardinality(trackedaccounts) FROM users").getStdout().trim());
                assertEquals("1",db.execInContainer("psql","-At","-U",db.getUsername(),"-d","restore_check","-c","SELECT count(*) FROM matchpreview").getStdout().trim());
                // The backup really represents the old schema, not the database after migrations.
                assertEquals("PRIMARY KEY (matchid)",db.execInContainer("psql","-At","-U",db.getUsername(),"-d","restore_check","-c",
                        "SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid='matchpreview'::regclass AND contype='p'").getStdout().trim());
            }
        }
    }
}
