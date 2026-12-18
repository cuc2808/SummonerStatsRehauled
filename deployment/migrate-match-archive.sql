-- Additive phase-2 migration. No existing table or account data is modified.
-- Run with psql -v ON_ERROR_STOP=1 after taking a database backup.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS match_record (
    match_id varchar(255) PRIMARY KEY,
    platform_id varchar(255),
    queue_id integer,
    game_mode varchar(255),
    patch varchar(255),
    game_creation bigint,
    game_duration bigint,
    details jsonb
);

CREATE TABLE IF NOT EXISTS match_participant (
    match_id varchar(255) NOT NULL,
    puuid varchar(255) NOT NULL,
    participant_id integer,
    champion_id integer,
    champion_name varchar(255),
    team_id integer,
    team_position varchar(255),
    win boolean,
    kills integer,
    deaths integer,
    assists integer,
    lane_minions integer,
    neutral_minions integer,
    gold_earned integer,
    damage_to_champions integer,
    damage_taken integer,
    vision_score integer,
    wards_placed integer,
    wards_killed integer,
    early_surrender boolean,
    PRIMARY KEY (match_id, puuid)
);

CREATE TABLE IF NOT EXISTS match_ban (
    match_id varchar(255) NOT NULL,
    team_id integer NOT NULL,
    pick_turn integer NOT NULL,
    champion_id integer,
    PRIMARY KEY (match_id, team_id, pick_turn)
);

-- Also add constraints if Hibernate's existing update mode created the tables first.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'match_participant_record_fk'
                   AND conrelid = 'match_participant'::regclass) THEN
        ALTER TABLE match_participant ADD CONSTRAINT match_participant_record_fk
            FOREIGN KEY (match_id) REFERENCES match_record(match_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'match_ban_record_fk'
                   AND conrelid = 'match_ban'::regclass) THEN
        ALTER TABLE match_ban ADD CONSTRAINT match_ban_record_fk
            FOREIGN KEY (match_id) REFERENCES match_record(match_id);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS match_record_filter_idx ON match_record (queue_id, patch, game_creation);
CREATE INDEX IF NOT EXISTS match_participant_player_idx ON match_participant (puuid, match_id);
CREATE INDEX IF NOT EXISTS match_participant_champion_idx ON match_participant (champion_id, team_position, match_id);
CREATE INDEX IF NOT EXISTS match_ban_champion_idx ON match_ban (champion_id, match_id);
COMMIT;
