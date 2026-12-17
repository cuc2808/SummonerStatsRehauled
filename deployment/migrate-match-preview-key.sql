-- Upgrade the legacy matchId-only key without deleting or rewriting any rows.
BEGIN;
SET LOCAL lock_timeout = '10s';

DO $$
DECLARE
    primary_name text;
    primary_columns text[];
    preserved_rows bigint;
BEGIN
    IF to_regclass('public.matchpreview') IS NULL THEN
        RAISE EXCEPTION 'public.matchpreview does not exist. Check the selected database.';
    END IF;

    LOCK TABLE public.matchpreview IN ACCESS EXCLUSIVE MODE;

    SELECT c.conname, array_agg(a.attname::text ORDER BY k.position)
    INTO primary_name, primary_columns
    FROM pg_constraint c
    CROSS JOIN LATERAL unnest(c.conkey) WITH ORDINALITY AS k(attnum, position)
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
    WHERE c.conrelid = 'public.matchpreview'::regclass AND c.contype = 'p'
    GROUP BY c.conname;

    IF primary_columns = ARRAY['matchid', 'puuid'] OR primary_columns = ARRAY['puuid', 'matchid'] THEN
        RAISE NOTICE 'The match-preview primary key already includes matchId and puuid.';
        RETURN;
    END IF;
    IF primary_columns IS DISTINCT FROM ARRAY['matchid'] THEN
        RAISE EXCEPTION 'Unexpected match-preview primary key: %. Migration stopped.', primary_columns;
    END IF;
    IF EXISTS (SELECT 1 FROM public.matchpreview WHERE puuid IS NULL OR btrim(puuid) = '') THEN
        RAISE EXCEPTION 'Some match previews have no player ID. Migration stopped without deleting data.';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE contype = 'f' AND confrelid = 'public.matchpreview'::regclass) THEN
        RAISE EXCEPTION 'Other tables reference the old match-preview key. Review those references before migrating.';
    END IF;

    SELECT count(*) INTO preserved_rows FROM public.matchpreview;
    EXECUTE format('ALTER TABLE public.matchpreview DROP CONSTRAINT %I', primary_name);
    ALTER TABLE public.matchpreview ADD CONSTRAINT matchpreview_pkey PRIMARY KEY (matchid, puuid);
    RAISE NOTICE 'Match-preview key upgraded to (matchId, puuid); % existing rows retained.', preserved_rows;
END $$;

COMMIT;
