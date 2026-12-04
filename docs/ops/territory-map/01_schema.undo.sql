-- Undo 01_schema.sql. Drops ONLY the two new tables. Guarded: refuses if either table
-- holds rows other than the territory-map import (run 02_load_data.undo.sql first).
BEGIN;
DO $g$
BEGIN
  IF to_regclass('public.sales_territories') IS NOT NULL AND EXISTS (SELECT 1 FROM public.sales_territories) THEN
    RAISE EXCEPTION 'GUARD: sales_territories has rows; run 02_load_data.undo.sql first'; END IF;
  IF to_regclass('public.sales_territory_reference_pins') IS NOT NULL AND EXISTS (SELECT 1 FROM public.sales_territory_reference_pins) THEN
    RAISE EXCEPTION 'GUARD: sales_territory_reference_pins has rows; run 02_load_data.undo.sql first'; END IF;
END $g$;
DROP TABLE IF EXISTS public.sales_territory_reference_pins;
DROP TABLE IF EXISTS public.sales_territories;
COMMIT;
