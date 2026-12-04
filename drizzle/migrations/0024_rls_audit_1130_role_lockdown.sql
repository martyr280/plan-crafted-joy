-- 01_apply_p0_signup_role_lockdown.sql   RLS-AUDIT-1130  (NOT APPLIED - needs Marty's own go)
-- P0: every new auth user (open email signup, Google OAuth, and the public magic-link server fn) is auto-granted
--     ops_orders -> reads orders/inbound_emails/price_list/customer_price_levels/archiver_*, writes orders, inbound_emails,
--     quotes, RMAs, sku_crossref, customer_price_levels. Also 34 SELECT USING(true) policies expose SPIFF/RMA/dispatch/
--     truck-capacity data to ANY signed-in account, even one with no role.
-- Fix: (1) stop the default role grant; (2) the 34 'any authenticated' read policies now require holding at least one app role.
-- Branch managers hold no user_roles rows and are already blocked by RESTRICTIVE branch_manager_deny on these tables -> unchanged.
-- Run 00_precheck_backup.sql first and keep its output. Undo: 01_undo.sql.
SET LOCAL lock_timeout = '5s';
DO $g$
DECLARE n int;
BEGIN
  IF md5(pg_get_functiondef('public.handle_new_user()'::regprocedure)) <> 'c710443523c753008e3bc1d466c3056f' THEN
    RAISE EXCEPTION 'GUARD: handle_new_user changed since audit (md5 mismatch) - re-audit before applying';
  END IF;
  SELECT count(*) INTO n FROM pg_policies WHERE schemaname='public' AND cmd='SELECT' AND permissive='PERMISSIVE'
     AND roles='{authenticated}' AND qual ~* '^\(?true\)?$' AND (tablename, policyname) IN (
    ('activity_events','activity read'),
    ('app_settings','settings read auth'),
    ('catalog_items','catalog_items_read'),
    ('catalogs','catalogs_read'),
    ('dispatch_driver_map','Authenticated can view dispatch driver map'),
    ('dispatch_run_exceptions','auth read run exceptions'),
    ('dispatch_runs','Authenticated can view dispatch runs'),
    ('dispatch_stops','Authenticated can view dispatch stops'),
    ('rma_entity_monthly','Authenticated can read rma entity monthly'),
    ('rma_snapshot_rows','Authenticated can read rma snapshot rows'),
    ('rma_snapshots','Authenticated can read rma snapshots'),
    ('route_cutoffs','Authenticated can view route cutoffs'),
    ('route_salespeople','route_salespeople readable by authenticated'),
    ('route_stop_sequences','Authenticated can view stop sequences'),
    ('samsara_address_map','Authenticated can view address map'),
    ('sku_family_image_overrides','family overrides read'),
    ('sku_image_cache','image cache read'),
    ('spiff_automation','spiff_automation read'),
    ('spiff_checks','spiff_checks read'),
    ('spiff_contacts','spiff_contacts read'),
    ('spiff_programs','spiff_programs read'),
    ('spiff_run_lines','spiff_run_lines read'),
    ('spiff_runs','spiff_runs read'),
    ('truck_capacity_forecast_log','auth read forecast log'),
    ('truck_capacity_model_versions','auth read model versions'),
    ('truck_capacity_p21_demand','auth read demand'),
    ('truck_capacity_routes','auth read routes'),
    ('truck_capacity_runs','auth read runs'),
    ('truck_capacity_settings','auth read settings'),
    ('truck_capacity_shadow_forecast_log','auth read shadow forecast log'),
    ('truck_capacity_sheet_map','auth read sheet map'),
    ('truck_capacity_sync_log','auth read sync log'),
    ('truck_capacity_sync_state','auth read sync state'),
    ('website_items','website_items_read'));
  IF n <> 34 THEN RAISE EXCEPTION 'GUARD: expected 34 USING(true) policies, found %', n; END IF;
  IF to_regprocedure('private.current_user_has_any_app_role()') IS NOT NULL THEN RAISE EXCEPTION 'GUARD: helper already exists'; END IF;
  SELECT count(*) INTO n FROM auth.users u WHERE NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=u.id) AND NOT private.is_branch_manager(u.id);
  IF n <> 0 THEN RAISE EXCEPTION 'GUARD: % non-branch users have no role and would lose read access; review first', n; END IF;
END $g$;

-- Caller-scoped only (no uuid arg, so it cannot be used to probe other users). Owner = postgres (BYPASSRLS),
-- so reading user_roles inside it does not re-enter user_roles RLS (no recursion). user_roles has a unique (user_id, role) index.
CREATE FUNCTION private.current_user_has_any_app_role()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $f$ SELECT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid()) $f$;
ALTER FUNCTION private.current_user_has_any_app_role() OWNER TO postgres;
REVOKE ALL ON FUNCTION private.current_user_has_any_app_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_user_has_any_app_role() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_reserved boolean; v_invite uuid;
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email,'@',1)));

  PERFORM 1 FROM public.branch_manager_invites
   WHERE email_normalized = lower(NEW.email)
     AND NOT (status = 'cancelled' AND first_claimed_at IS NULL)
   FOR UPDATE;
  v_reserved := FOUND;

  IF v_reserved THEN
    SELECT id INTO v_invite FROM public.branch_manager_invites
     WHERE email_normalized = lower(NEW.email)
       AND NOT (status = 'cancelled' AND first_claimed_at IS NULL)
       AND created_user_id IS NULL
     ORDER BY (status NOT IN ('cancelled','revoked')) DESC, updated_at DESC
     LIMIT 1;
    IF v_invite IS NULL THEN
      RAISE EXCEPTION 'email reserved by a warehouse-manager invite' USING ERRCODE = '42501';
    END IF;
    PERFORM set_config('nelson.bm_rpc', 'on', true);
    UPDATE public.branch_manager_invites SET created_user_id = NEW.id WHERE id = v_invite;
    RETURN NEW;
  END IF;

  -- RLS-AUDIT-1130 P0 fix: no default role. Roles are granted only by an admin
  -- (inviteUser / createUserWithPassword / setUserRole). Previously granted ops_orders to every new user.
  RETURN NEW;
END;
$function$;

ALTER POLICY "activity read" ON public."activity_events" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "settings read auth" ON public."app_settings" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "catalog_items_read" ON public."catalog_items" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "catalogs_read" ON public."catalogs" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "Authenticated can view dispatch driver map" ON public."dispatch_driver_map" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "auth read run exceptions" ON public."dispatch_run_exceptions" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "Authenticated can view dispatch runs" ON public."dispatch_runs" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "Authenticated can view dispatch stops" ON public."dispatch_stops" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "Authenticated can read rma entity monthly" ON public."rma_entity_monthly" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "Authenticated can read rma snapshot rows" ON public."rma_snapshot_rows" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "Authenticated can read rma snapshots" ON public."rma_snapshots" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "Authenticated can view route cutoffs" ON public."route_cutoffs" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "route_salespeople readable by authenticated" ON public."route_salespeople" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "Authenticated can view stop sequences" ON public."route_stop_sequences" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "Authenticated can view address map" ON public."samsara_address_map" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "family overrides read" ON public."sku_family_image_overrides" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "image cache read" ON public."sku_image_cache" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "spiff_automation read" ON public."spiff_automation" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "spiff_checks read" ON public."spiff_checks" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "spiff_contacts read" ON public."spiff_contacts" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "spiff_programs read" ON public."spiff_programs" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "spiff_run_lines read" ON public."spiff_run_lines" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "spiff_runs read" ON public."spiff_runs" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "auth read forecast log" ON public."truck_capacity_forecast_log" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "auth read model versions" ON public."truck_capacity_model_versions" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "auth read demand" ON public."truck_capacity_p21_demand" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "auth read routes" ON public."truck_capacity_routes" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "auth read runs" ON public."truck_capacity_runs" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "auth read settings" ON public."truck_capacity_settings" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "auth read shadow forecast log" ON public."truck_capacity_shadow_forecast_log" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "auth read sheet map" ON public."truck_capacity_sheet_map" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "auth read sync log" ON public."truck_capacity_sync_log" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "auth read sync state" ON public."truck_capacity_sync_state" USING ((SELECT private.current_user_has_any_app_role()));
ALTER POLICY "website_items_read" ON public."website_items" USING ((SELECT private.current_user_has_any_app_role()));

-- post-checks (abort whole txn if anything is off)
DO $p$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM pg_policies WHERE schemaname='public' AND cmd='SELECT' AND permissive='PERMISSIVE' AND qual ~* '^\(?true\)?$' AND roles='{authenticated}';
  IF n <> 0 THEN RAISE EXCEPTION 'POST: % USING(true) authenticated SELECT policies remain', n; END IF;
  IF pg_get_functiondef('public.handle_new_user()'::regprocedure) ILIKE '%''ops_orders''%' THEN RAISE EXCEPTION 'POST: default grant still present'; END IF;
  -- effective-policy check: on the 34 tables, every PERMISSIVE SELECT/ALL policy must now be role- or user-gated
  SELECT count(*) INTO n FROM pg_policies WHERE schemaname='public' AND permissive='PERMISSIVE' AND cmd IN ('SELECT','ALL')
     AND tablename IN (SELECT DISTINCT tablename FROM pg_policies WHERE qual LIKE '%current_user_has_any_app_role%')
     AND coalesce(qual,'') !~* '(has_role|auth\.uid|current_user_has_any_app_role|is_[a-z_]+\()';
  IF n <> 0 THEN RAISE EXCEPTION 'POST: % ungated permissive SELECT/ALL policies remain on the 34 tables', n; END IF;
  SELECT count(*) INTO n FROM pg_class c JOIN pg_namespace s ON s.oid=c.relnamespace
   WHERE s.nspname='public' AND c.relkind IN ('r','p') AND NOT c.relrowsecurity;
  IF n <> 0 THEN RAISE EXCEPTION 'POST: % public tables without RLS', n; END IF;
END $p$;
