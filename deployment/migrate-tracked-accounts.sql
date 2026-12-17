-- Run once after the new backend has updated the schema, before opening the UI.
-- Retain users.trackedAccounts so the previous backend can still read its data.
BEGIN;

DO $$
DECLARE
    legacy_type text;
    unresolved bigint;
BEGIN
    SELECT data_type INTO legacy_type
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users'
      AND column_name = 'trackedaccounts';

    IF legacy_type IS NULL THEN
        RAISE NOTICE 'No legacy tracked-account column; nothing to migrate.';
        RETURN;
    END IF;
    IF legacy_type <> 'ARRAY' THEN
        RAISE EXCEPTION 'Unexpected legacy tracked-account type: %. Migration stopped without changing data.', legacy_type;
    END IF;
    IF to_regclass('public.user_tracked_accounts') IS NULL THEN
        RAISE EXCEPTION 'The new user_tracked_accounts table does not exist. Update the backend schema first.';
    END IF;

    LOCK TABLE public.users, public.user_tracked_accounts IN SHARE ROW EXCLUSIVE MODE;

    SELECT count(*) INTO unresolved
    FROM public.users u
    CROSS JOIN LATERAL unnest(u.trackedaccounts) AS old(puuid)
    LEFT JOIN public.accountidentity a ON a.puuid = old.puuid
    WHERE NOT EXISTS (SELECT 1 FROM public.user_tracked_accounts n WHERE n.user_id = u.id)
      AND (a.puuid IS NULL OR a.gamename IS NULL OR a.tagline IS NULL OR a.region IS NULL);

    IF unresolved > 0 THEN
        RAISE EXCEPTION '% legacy tracked accounts could not be matched. Migration stopped; retain the backup and reconcile these accounts before continuing.', unresolved;
    END IF;

    INSERT INTO public.user_tracked_accounts (user_id, account_order, gamename, tagline, region)
    SELECT u.id, (old.position - 1)::integer, a.gamename, a.tagline, a.region
    FROM public.users u
    CROSS JOIN LATERAL unnest(u.trackedaccounts) WITH ORDINALITY AS old(puuid, position)
    JOIN public.accountidentity a ON a.puuid = old.puuid
    WHERE NOT EXISTS (SELECT 1 FROM public.user_tracked_accounts n WHERE n.user_id = u.id);

    RAISE NOTICE 'Tracked-account migration completed; legacy data retained.';
END $$;

COMMIT;
