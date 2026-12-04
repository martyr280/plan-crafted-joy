-- Territory map schema (DDL + RLS only; contains NO territory, rep or sales data).
-- Prereq: 00_precheck_backup.sql output saved. Single transaction; guards abort on drift.
-- No PostGIS (not enabled; not adding extensions): polygons are GeoJSON jsonb.
-- Read access: admin OR sales_manager only (same gate as sales_report_rows).
-- Deliberately NOT "any role" and NOT "authenticated = true": open signup still grants
-- ops_orders to every new account (Nov 30 audit P0, brain 01M8PD4PTAHHNZ98HAMY0YMP9T).
-- has_role() already returns false for non-branch roles when the user holds branch_manager.
-- No INSERT/UPDATE/DELETE policies: rows are loaded only by the guarded off-repo data script.
BEGIN;

DO $g$
BEGIN
  IF to_regclass('public.sales_territories') IS NOT NULL THEN RAISE EXCEPTION 'GUARD: public.sales_territories already exists'; END IF;
  IF to_regclass('public.sales_territory_reference_pins') IS NOT NULL THEN RAISE EXCEPTION 'GUARD: public.sales_territory_reference_pins already exists'; END IF;
  IF to_regprocedure('public.has_role(uuid, public.app_role)') IS NULL THEN RAISE EXCEPTION 'GUARD: public.has_role(uuid, app_role) missing'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='app_role' AND e.enumlabel='sales_manager') THEN
    RAISE EXCEPTION 'GUARD: app_role sales_manager missing'; END IF;
END $g$;

CREATE TABLE public.sales_territories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,                -- label, " Proposed" suffix stripped
  raw_name    text NOT NULL,                -- name exactly as in the source
  rep_label   text NOT NULL,                -- rep or area label shown in filters
  geometry    jsonb NOT NULL CHECK (geometry->>'type' IN ('Polygon','MultiPolygon') AND jsonb_typeof(geometry->'coordinates')='array'),
  source      text NOT NULL,                -- e.g. 'jacob-google-earth-2025-2026'
  source_ref  text,                         -- source placemark id
  imported_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source, raw_name)
);

CREATE TABLE public.sales_territory_reference_pins (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source        text NOT NULL,
  source_ref    text NOT NULL,              -- source placemark id
  folder        text NOT NULL,
  territory_raw text,
  account_name  text NOT NULL,
  sales_2025    numeric,
  sales_2026    numeric,
  change        numeric,
  lat           double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lon           double precision NOT NULL CHECK (lon BETWEEN -180 AND 180),
  imported_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source, source_ref)
);
COMMENT ON TABLE public.sales_territory_reference_pins IS 'INTERNAL reference only (third-party map export). Not the source of truth for sales; Nelson sales_report_rows is.';

ALTER TABLE public.sales_territories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_territory_reference_pins ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.sales_territories, public.sales_territory_reference_pins FROM anon, authenticated, PUBLIC;
GRANT SELECT ON public.sales_territories, public.sales_territory_reference_pins TO authenticated;
GRANT ALL ON public.sales_territories, public.sales_territory_reference_pins TO service_role;

CREATE POLICY "territories readable by admin or sales manager" ON public.sales_territories
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'sales_manager'::public.app_role));

CREATE POLICY "reference pins readable by admin or sales manager" ON public.sales_territory_reference_pins
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'sales_manager'::public.app_role));

-- Post-checks
DO $p$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM pg_policies WHERE schemaname='public' AND tablename IN ('sales_territories','sales_territory_reference_pins');
  IF n <> 2 THEN RAISE EXCEPTION 'POSTCHECK: expected 2 policies, found %', n; END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename IN ('sales_territories','sales_territory_reference_pins') AND (qual ILIKE '%true%' OR 'anon' = ANY(roles))) THEN
    RAISE EXCEPTION 'POSTCHECK: permissive policy found'; END IF;
  IF has_table_privilege('anon','public.sales_territories','SELECT') OR has_table_privilege('anon','public.sales_territory_reference_pins','SELECT') THEN
    RAISE EXCEPTION 'POSTCHECK: anon has SELECT'; END IF;
  IF (SELECT count(*) FROM public.sales_territories) <> 0 OR (SELECT count(*) FROM public.sales_territory_reference_pins) <> 0 THEN
    RAISE EXCEPTION 'POSTCHECK: new tables not empty'; END IF;
END $p$;

COMMIT;
