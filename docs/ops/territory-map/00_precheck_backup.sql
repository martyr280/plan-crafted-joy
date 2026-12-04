-- Territory map: read-only pre-check + backup. Run FIRST and save the output to
-- /workspace/ndi/territory-map-1204/backups/00_precheck_<timestamp>.json
-- Nothing here writes. Expected: both tables absent, has_role present, roles present.
SELECT json_build_object(
  'taken_at', now(),
  'sales_territories_exists', to_regclass('public.sales_territories') IS NOT NULL,
  'reference_pins_exists', to_regclass('public.sales_territory_reference_pins') IS NOT NULL,
  'has_role_fn', to_regprocedure('public.has_role(uuid, public.app_role)') IS NOT NULL,
  'app_roles', (SELECT array_agg(enumlabel::text ORDER BY enumsortorder) FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' AND t.typname='app_role'),
  'admin_or_sales_manager_users', (SELECT count(DISTINCT user_id) FROM public.user_roles WHERE role IN ('admin','sales_manager')),
  'postgis', EXISTS (SELECT 1 FROM pg_extension WHERE extname='postgis'),
  'public_policy_count', (SELECT count(*) FROM pg_policies WHERE schemaname='public')
) AS precheck;
