-- Apply after the phase 2 match archive, before installing the phase 8 backend.
BEGIN;
CREATE TABLE IF NOT EXISTS match_timeline (
    match_id varchar(255) PRIMARY KEY REFERENCES match_record(match_id),
    details jsonb NOT NULL,
    collected_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
