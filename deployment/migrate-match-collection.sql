-- Apply after migrate-match-archive.sql, before enabling COLLECTOR_ENABLED.
BEGIN;
CREATE TABLE IF NOT EXISTS collection_state (
    id integer PRIMARY KEY CHECK (id = 1),
    progress jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS collection_match_source (
    match_id varchar(255) PRIMARY KEY REFERENCES match_record(match_id),
    source varchar(32) NOT NULL CHECK (source IN ('LEAGUE','ARCHIVE_PARTICIPANT')),
    seed_puuid varchar(255) NOT NULL,
    platform varchar(16) NOT NULL,
    observed_tier varchar(16),
    observed_division varchar(4),
    observed_at timestamptz NOT NULL
);
COMMIT;
