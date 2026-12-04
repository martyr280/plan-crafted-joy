-- 01_revoke_claim_admin.sql  NB-2 crit #3: claim_admin_if_none must not be callable by signed-in users.
-- With admins present it returns false, but if admin rows are ever removed any signed-in user could
-- become the first admin. Revoke EXECUTE from PUBLIC/anon/authenticated; keep service_role. Function body unchanged.
-- Backup: crit3-1204/backups/00_precheck_*.json. Undo: 01_revoke_claim_admin.undo.sql.
SET LOCAL lock_timeout = '5s';
DO $g$
BEGIN
  IF md5(pg_get_functiondef('public.claim_admin_if_none()'::regprocedure)) <> '53761114ee0c490081aaf15369dc7431' THEN
    RAISE EXCEPTION 'GUARD: claim_admin_if_none changed since precheck';
  END IF;
  IF NOT has_function_privilege('authenticated','public.claim_admin_if_none()','execute') THEN
    RAISE EXCEPTION 'GUARD: authenticated already cannot execute claim_admin_if_none';
  END IF;
  IF (SELECT count(*) FROM public.user_roles WHERE role='admin') < 1 THEN
    RAISE EXCEPTION 'GUARD: no admin rows exist; review before locking the bootstrap path';
  END IF;
END $g$;

REVOKE EXECUTE ON FUNCTION public.claim_admin_if_none() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_admin_if_none() TO service_role;

DO $p$
BEGIN
  IF has_function_privilege('authenticated','public.claim_admin_if_none()','execute') THEN
    RAISE EXCEPTION 'POST: authenticated can still execute claim_admin_if_none';
  END IF;
  IF has_function_privilege('anon','public.claim_admin_if_none()','execute') THEN
    RAISE EXCEPTION 'POST: anon can execute claim_admin_if_none';
  END IF;
  IF NOT has_function_privilege('service_role','public.claim_admin_if_none()','execute') THEN
    RAISE EXCEPTION 'POST: service_role lost execute';
  END IF;
  IF md5(pg_get_functiondef('public.claim_admin_if_none()'::regprocedure)) <> '53761114ee0c490081aaf15369dc7431' THEN
    RAISE EXCEPTION 'POST: function body changed';
  END IF;
END $p$;
