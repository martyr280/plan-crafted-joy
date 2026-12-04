// Read layer for the Territory Map. Everything goes through the signed-in user's own Supabase
// client so RLS (admin / sales_manager) applies; no service-role access, no writes.
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows, type PagedQuery } from "@/lib/supabase-fetch-all";
import type { Centroids, Pin, SalesRow, Territory } from "./accounts";
import type { TerritoryGeometry } from "./geometry";

export type RunInfo = { id: string; periodYear: number; periodMonth: number };
export type SalesData = { run: RunInfo | null; rows: SalesRow[] };
export type Loaded<T> = { status: "ok"; items: T } | { status: "missing" };

/**
 * The territory tables are created by a separate SQL step; until then PostgREST reports them missing.
 * Only the structured missing-relation codes (PGRST205 / 42P01) count, and the ORIGINAL database
 * message (pgMessage, not the label-prefixed Error.message) must name this exact table as a quoted
 * relation, so permission, network, other-table or name-prefix errors are never hidden.
 */
export function isMissingTableError(e: unknown, table: string): boolean {
  const err = e as { code?: unknown; pgMessage?: unknown } | null;
  if (err?.code !== "PGRST205" && err?.code !== "42P01") return false;
  if (typeof err.pgMessage !== "string") return false;
  const esc = table.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:'(?:public\\.)?${esc}'|"(?:public\\.)?${esc}")`).test(err.pgMessage);
}

const paged = <T>(query: unknown) => query as PagedQuery<T>;

export async function loadSales(): Promise<SalesData> {
  if (import.meta.env.DEV && import.meta.env.VITE_TERRITORY_FIXTURE === "1") {
    const m = await import("./fixture-loader");
    return m.fixtureSales();
  }
  const { data: runs, error } = await supabase
    .from("sales_report_runs")
    .select("id, period_year, period_month")
    .eq("status", "done")
    .order("run_at", { ascending: false })
    .limit(1);
  if (error) throw new Error("sales_report_runs read failed");
  const run = runs?.[0];
  if (!run) return { run: null, rows: [] };
  const rows = await fetchAllRows<SalesRow>(
    () =>
      paged<SalesRow>(
        supabase
          .from("sales_report_rows")
          .select(
            "cust_code, customer_name, rep_code, rep_name, bg, city, state, y2025, y_current, ann_current, id",
            { count: "exact" },
          )
          .eq("run_id", run.id),
      ),
    { label: "sales_report_rows", orderBy: [{ column: "id" }] },
  );
  return { run: { id: run.id, periodYear: run.period_year, periodMonth: run.period_month }, rows };
}

export async function loadTerritories(): Promise<Loaded<Territory[]>> {
  if (import.meta.env.DEV && import.meta.env.VITE_TERRITORY_FIXTURE === "1") {
    const m = await import("./fixture-loader");
    return { status: "ok", items: await m.fixtureTerritories() };
  }
  try {
    const rows = await fetchAllRows<{
      id: string;
      name: string;
      raw_name: string;
      rep_label: string;
      geometry: TerritoryGeometry;
    }>(
      () =>
        paged(
          supabase
            .from("sales_territories")
            .select("id, name, raw_name, rep_label, geometry", { count: "exact" }),
        ),
      { label: "sales_territories", orderBy: [{ column: "name" }, { column: "id" }] },
    );
    return {
      status: "ok",
      items: rows.map((r) => ({
        id: r.id,
        name: r.name,
        rawName: r.raw_name,
        repLabel: r.rep_label,
        geometry: r.geometry,
      })),
    };
  } catch (e) {
    if (isMissingTableError(e, "sales_territories")) return { status: "missing" };
    throw e;
  }
}

export async function loadPins(): Promise<Loaded<Pin[]>> {
  if (import.meta.env.DEV && import.meta.env.VITE_TERRITORY_FIXTURE === "1") {
    const m = await import("./fixture-loader");
    return { status: "ok", items: await m.fixturePins() };
  }
  try {
    const rows = await fetchAllRows<{
      account_name: string;
      folder: string | null;
      territory_raw: string | null;
      sales_2025: number | null;
      sales_2026: number | null;
      lat: number;
      lon: number;
    }>(
      () =>
        paged(
          supabase
            .from("sales_territory_reference_pins")
            .select("id, account_name, folder, territory_raw, sales_2025, sales_2026, lat, lon", {
              count: "exact",
            }),
        ),
      {
        label: "sales_territory_reference_pins",
        orderBy: [{ column: "id" }],
      },
    );
    return {
      status: "ok",
      items: rows.map((r) => ({
        name: r.account_name,
        folder: r.folder,
        territoryRaw: r.territory_raw,
        sales2025: r.sales_2025 === null ? null : Number(r.sales_2025),
        sales2026: r.sales_2026 === null ? null : Number(r.sales_2026),
        lat: Number(r.lat),
        lon: Number(r.lon),
      })),
    };
  } catch (e) {
    if (isMissingTableError(e, "sales_territory_reference_pins")) return { status: "missing" };
    throw e;
  }
}

/** Public-domain Census gazetteer centroids, fetched lazily. */
export async function loadCentroids(): Promise<Centroids> {
  const responses = await Promise.all(
    [1, 2, 3, 4].map((n) => fetch(`/geo/us-place-centroids-${n}.json`)),
  );
  if (responses.some((res) => !res.ok)) throw new Error("centroids unavailable");
  const parts = (await Promise.all(responses.map((res) => res.json()))) as Centroids[];
  return Object.assign({}, ...parts) as Centroids;
}
