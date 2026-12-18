-- Apply after migrate-match-archive.sql while automatic collection is disabled.
-- Index predicates match the existing statistics rules; no rows are rewritten/deleted.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';

CREATE INDEX IF NOT EXISTS match_record_eligible_order_idx
ON match_record (queue_id, game_creation DESC, match_id DESC)
WHERE game_duration > 300
AND lower(COALESCE(details #>> '{info,endOfGameResult}', '')) NOT IN ('abort', 'aborted');

CREATE INDEX IF NOT EXISTS match_participant_remake_idx
ON match_participant (match_id) WHERE early_surrender = true;
COMMIT;
