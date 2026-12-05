import { createServerFn } from "@tanstack/react-start";
import { requireAnyRole, LOGISTICS_ADMIN_ROLES } from "@/lib/role-gate.server";
import { denyLegacyBranchAccess } from "@/lib/branch-guard";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { estimatePallets } from "@/lib/truck-capacity/est-pallets";
import { runJob } from "./p21.server";
import {
  computeForecastForRoute,
  exportCapacityWorkbook,
  parseImportWorkbook,
  applyImportRows,
  runP21Snapshot,
  DEFAULT_P21_SQL,
  DEFAULT_P21_TRANSFER_SQL,
  validateP21SqlText,
  validateP21SqlOutput,
} from "./truck-capacity.server";
import { validateSelectSql, stripLeadingSqlComments } from "./sql-schedules.server";

async function hasAnyRoleSrv(userId: string, roles: string[]): Promise<boolean> {
  for (const role of roles) {
    const { data, error } = await supabaseAdmin.rpc("has_role", { _user_id: userId, _role: role as any });
    // A failed check is an error, not "no role" — callers would otherwise show an empty view.
    if (error) throw new Error("Unable to verify access");
    if (data) return true;
  }
  return false;
}

async function requireOpsOrAdmin(userId: string) {
  const ok = await hasAnyRoleSrv(userId, ["admin", "ops_logistics_admin", "ops_orders"]);
  if (!ok) throw new Error("ops_orders, ops_logistics_admin, or admin role required");
}

async function requireLogisticsAdmin(userId: string) {
  const ok = await hasAnyRoleSrv(userId, ["admin", "ops_logistics_admin"]);
  if (!ok) throw new Error("Logistics admin or admin role required");
}

export const listTruckRoutes = createServerFn({ method: "GET" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireAnyRole(context.userId);
    const { data, error } = await supabaseAdmin
      .from("truck_capacity_routes")
      .select("*")
      .order("hub", { ascending: true })
      .order("sort_order", { ascending: true });
    if (error) throw new Error(error.message);
    return { routes: data ?? [] };
  });

/**
 * Freshness of the imported actuals, computed across ALL runs — deliberately not
 * from the 84-day window the Overview tab fetches, so the staleness banner stays
 * honest if Joe's tracker uploads lapse past that window.
 */
export const getTruckRunsFreshness = createServerFn({ method: "GET" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireAnyRole(context.userId);
    const { data, error } = await supabaseAdmin
      .from("truck_capacity_runs")
      .select("run_date")
      .order("run_date", { ascending: false })
      .limit(1);
    if (error) throw new Error(error.message);
    const maxRunDate: string | null = data?.[0]?.run_date ?? null;
    let ageDays: number | null = null;
    if (maxRunDate) {
      const today = new Date();
      const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
      ageDays = Math.round((todayUtc - Date.parse(`${maxRunDate}T00:00:00Z`)) / 86_400_000);
    }
    return { maxRunDate, ageDays };
  });

export const listTruckRuns = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) =>
    z
      .object({
        routeId: z.string().uuid().optional(),
        from: z.string().optional(),
        to: z.string().optional(),
        limit: z.number().int().min(1).max(5000).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireAnyRole(context.userId);
    // Top-N read: only the first `limit` rows (default 500), never the whole table.
    const { fetchFirstRows } = await import("./supabase-fetch-all");
    const rows = await fetchFirstRows<any>(
      () => {
        let q = supabaseAdmin.from("truck_capacity_runs").select("*");
        if (data.routeId) q = q.eq("route_id", data.routeId);
        if (data.from) q = q.gte("run_date", data.from);
        if (data.to) q = q.lte("run_date", data.to);
        return q as any;
      },
      data.limit ?? 500,
      {
        label: "listTruckRuns truck_capacity_runs",
        orderBy: [{ column: "run_date", ascending: false }, { column: "id" }],
      },
    );
    return { rows };
  });

const UpsertRun = z.object({
  id: z.string().uuid().optional(),
  route_id: z.string().uuid(),
  run_date: z.string(),
  run_seq: z.number().int().min(1).max(10).default(1),
  capacity_frac: z.number().min(0).max(1.25),
  vendor_pickup_frac: z.number().min(0).max(1.25).nullable().optional(),
  driver: z.string().nullable().optional(),
  pallet_count: z.number().int().nullable().optional(),
  returned_pallets: z.number().int().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const upsertTruckRun = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => UpsertRun.parse(i))
  .handler(async ({ data, context }) => {
    await requireOpsOrAdmin(context.userId);
    const payload = { ...data, source: "manual", entered_by: context.userId };
    if (data.id) {
      const { error } = await supabaseAdmin
        .from("truck_capacity_runs")
        .update(payload)
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: ins, error } = await supabaseAdmin
      .from("truck_capacity_runs")
      .upsert(payload, { onConflict: "route_id,run_date,run_seq" })
      .select("id")
      .single();
    if (error || !ins) throw new Error(error?.message ?? "insert failed");
    return { id: ins.id };
  });

export const deleteTruckRun = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await requireOpsOrAdmin(context.userId);
    const { error } = await supabaseAdmin.from("truck_capacity_runs").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getTruckForecast = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) =>
    z
      .object({
        routeId: z.string().uuid(),
        horizonDays: z.number().int().min(1).max(60).optional(),
        method: z.enum(["auto", "baseline", "model"]).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireAnyRole(context.userId);
    const scope = await scopedRouteCodesFor(context.userId);
    if (scope.scoped) {
      const { data: r, error: rErr } = await supabaseAdmin
        .from("truck_capacity_routes").select("code").eq("id", data.routeId).maybeSingle();
      if (rErr) throw new Error("Couldn't load your route access. Try again.");
      if (!r || !scope.codes?.has(String((r as any).code).toUpperCase())) throw new Error("You do not have access to this route");
    }
    return computeForecastForRoute(data.routeId, data.horizonDays ?? 28, data.method ?? "auto");
  });

export const retrainTruckModel = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireLogisticsAdmin(context.userId);
    const { trainAndMaybePromote } = await import("./truck-capacity/train");
    return trainAndMaybePromote(context.userId);
  });

export const listTruckModelVersions = createServerFn({ method: "GET" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireAnyRole(context.userId);
    const { data, error } = await supabaseAdmin
      .from("truck_capacity_model_versions")
      .select(
        "id, trained_at, lambda, blend_w, train_rows, holdout_mae_baseline, holdout_mae_model, holdout_mae_blend, wape_baseline, wape_model, wape_blend, promoted, notes",
      )
      .order("trained_at", { ascending: false })
      .limit(20);
    if (error) throw new Error(error.message);
    return { versions: data ?? [] };
  });

export const getTruckAccuracy = createServerFn({ method: "GET" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireAnyRole(context.userId);
    const { data: promoted } = await supabaseAdmin
      .from("truck_capacity_model_versions")
      .select(
        "id, trained_at, lambda, blend_w, holdout_mae_baseline, holdout_mae_model, holdout_mae_blend, wape_baseline, wape_model, wape_blend, per_route_mae, notes",
      )
      .eq("promoted", true)
      .order("trained_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { data: latest } = await supabaseAdmin
      .from("truck_capacity_model_versions")
      .select(
        "id, trained_at, lambda, blend_w, holdout_mae_baseline, holdout_mae_model, holdout_mae_blend, wape_baseline, wape_model, wape_blend, per_route_mae, promoted, notes",
      )
      .order("trained_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return { promoted: promoted ?? null, latest: latest ?? null };
  });

export const getTruckSettings = createServerFn({ method: "GET" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireAnyRole(context.userId, LOGISTICS_ADMIN_ROLES);
    const { data } = await supabaseAdmin
      .from("truck_capacity_settings")
      .select("*")
      .eq("singleton", true)
      .maybeSingle();
    return {
      settings: data,
      defaultP21Sql: DEFAULT_P21_SQL,
      defaultP21TransferSql: DEFAULT_P21_TRANSFER_SQL,
    };
  });

export const updateTruckSettings = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) =>
    z
      .object({
        capacity_basis: z.enum(["pallets", "weight", "cube"]),
        vendor_pickup_counts: z.boolean(),
        p21_sql: z.string().max(20000).nullable().optional(),
        p21_transfer_sql: z.string().max(20000).nullable().optional(),
        excluded_p21_codes: z.array(z.string().max(64)).max(200).nullable().optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireLogisticsAdmin(context.userId);
    // Sanity-check any custom SQL text before persisting. Null/empty means
    // "use the default" — no check needed. A stored query that fails the
    // column contract would silently poison every nightly snapshot, so we
    // refuse the save instead.
    for (const [field, sql] of [
      ["p21_sql", data.p21_sql],
      ["p21_transfer_sql", data.p21_transfer_sql],
    ] as const) {
      if (sql == null) continue;
      const trimmed = sql.trim();
      if (!trimmed) continue;
      try {
        validateSelectSql(trimmed);
      } catch (e: any) {
        throw new Error(`${field}: ${e?.message ?? String(e)}`);
      }
      const kind = field === "p21_transfer_sql" ? "transfers" : "orders";
      const check = validateP21SqlText(trimmed, kind);
      if (check.errors.length > 0) {
        throw new Error(`${field} output contract failed: ${check.errors.join(" ")}`);
      }
    }
    // Normalize excluded codes (uppercase, trimmed, deduped) so matcher can
    // rely on a stable case-insensitive compare and admins see a clean list.
    const patch: Record<string, any> = { ...data, updated_by: context.userId };
    if (data.excluded_p21_codes !== undefined) {
      const norm = Array.from(
        new Set(
          (data.excluded_p21_codes ?? [])
            .map((s) =>
              String(s ?? "")
                .trim()
                .toUpperCase(),
            )
            .filter(Boolean),
        ),
      );
      patch.excluded_p21_codes = norm;
    }
    const { error } = await supabaseAdmin
      .from("truck_capacity_settings")
      .update(patch as any)
      .eq("singleton", true);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateRoutePalletsPerTruck = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) =>
    z
      .object({
        updates: z
          .array(
            z.object({
              id: z.string().uuid(),
              pallets_full_truck: z.number().int().min(1).max(60).nullable().optional(),
              cube_full_truck_ft3: z.number().min(0).max(20000).nullable().optional(),
              weight_full_truck_lbs: z.number().min(0).max(200000).nullable().optional(),
              p21_route_code: z.string().max(128).nullable().optional(),
              cutoff_time: z.string().max(128).nullable().optional(),
              p21_cities: z.array(z.string().max(80)).max(50).nullable().optional(),
              p21_states: z.array(z.string().max(4)).max(20).nullable().optional(),
              ship_to_zip_prefixes: z.array(z.string().max(6)).max(50).nullable().optional(),
            }),
          )
          .max(200),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireLogisticsAdmin(context.userId);
    for (const u of data.updates) {
      const { id, ...rest } = u;
      // Only include keys that were explicitly provided (undefined = untouched).
      const patch: Record<string, any> = {};
      for (const [k, v] of Object.entries(rest)) if (v !== undefined) patch[k] = v;
      if (Object.keys(patch).length === 0) continue;
      const { error } = await supabaseAdmin
        .from("truck_capacity_routes")
        .update(patch as any)
        .eq("id", id);
      if (error) throw new Error(error.message);
    }
    return { ok: true, updated: data.updates.length };
  });

export const previewTruckImport = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ fileBase64: z.string().min(1) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireLogisticsAdmin(context.userId);
    const report = await parseImportWorkbook(data.fileBase64);
    return { ...report, fileBase64: data.fileBase64, canCommit: report.quarantine.length === 0 };
  });

export const commitTruckImport = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ fileBase64: z.string().min(1) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireLogisticsAdmin(context.userId);
    const report = await parseImportWorkbook(data.fileBase64);
    if (report.quarantine.length)
      throw new Error(
        "Workbook has quarantined rows; resolve units and departure labels before import",
      );
    const result = await applyImportRows(report.rows);
    return { ...result, retrain: null };
  });

export const exportTruckWorkbook = createServerFn({ method: "GET" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireAnyRole(context.userId);
    const buf = await exportCapacityWorkbook();
    return {
      base64: buf.toString("base64"),
      filename: `truck-capacity-${new Date().toISOString().slice(0, 10)}.xlsx`,
    };
  });

async function buildSnapshotReadout(startedAt: Date) {
  const { fetchAllRows } = await import("./supabase-fetch-all");
  const rows = await fetchAllRows<any>(
    () =>
      supabaseAdmin
        .from("truck_capacity_p21_demand")
        .select(
          "route_id, ship_date, projected_capacity_frac, total_cube_ft, total_weight_lbs, est_pallets, order_count",
          { count: "exact" },
        )
        .gte("snapshot_at", startedAt.toISOString()) as any,
    { label: "snapshot readout truck_capacity_p21_demand", orderBy: [{ column: "id" }] },
  );
  const list = rows;
  const withFrac = list.filter((r) => r.projected_capacity_frac != null);
  const fracs = withFrac.map((r) => Number(r.projected_capacity_frac));
  const min = fracs.length ? Math.min(...fracs) : null;
  const max = fracs.length ? Math.max(...fracs) : null;
  const avg = fracs.length ? fracs.reduce((a, b) => a + b, 0) / fracs.length : null;
  const capped = fracs.filter((f) => f >= 1.499999).length;
  const routeIds = Array.from(new Set(withFrac.map((r) => r.route_id)));
  const { data: routeRows } = routeIds.length
    ? await supabaseAdmin
        .from("truck_capacity_routes")
        .select("id, code, hub, cube_full_truck_ft3, pallets_full_truck")
        .in("id", routeIds)
    : {
        data: [] as {
          id: string;
          code: string;
          hub: string;
          cube_full_truck_ft3: number | null;
          pallets_full_truck: number | null;
        }[],
      };
  const codeById = new Map((routeRows ?? []).map((r) => [r.id, `${r.code} · ${r.hub}`]));
  const capById = new Map((routeRows ?? []).map((r) => [r.id, r]));
  const top5 = [...withFrac]
    .sort((a, b) => Number(b.projected_capacity_frac) - Number(a.projected_capacity_frac))
    .slice(0, 5)
    .map((r) => {
      const cap = capById.get(r.route_id);
      return {
        route: codeById.get(r.route_id) ?? r.route_id,
        ship_date: r.ship_date,
        projected_capacity_frac: Number(Number(r.projected_capacity_frac).toFixed(3)),
        total_cube_ft: r.total_cube_ft,
        total_weight_lbs: r.total_weight_lbs,
        // Recompute. The stored est_pallets column can be stale after a route edit.
        est_pallets: estimatePallets({
          cube: r.total_cube_ft,
          cubeFullTruckFt3: cap?.cube_full_truck_ft3,
          palletsFullTruck: cap?.pallets_full_truck,
        }),
        order_count: r.order_count,
      };
    });
  return {
    demandRowsWritten: list.length,
    rowsWithProjection: withFrac.length,
    projectedFracMin: min,
    projectedFracMax: max,
    projectedFracAvg: avg,
    rowsAtCap_1_5: capped,
    top5ByProjectedFrac: top5,
  };
}

function plausibilityWarnings(
  r: { avg: number | null; min: number | null; max: number | null; count: number; capped: number },
  unmatched: string[],
) {
  const warnings: string[] = [];
  if (r.count === 0) {
    warnings.push(
      "No rows have projected_capacity_frac — every route lacks cube/weight full-truck targets, or nothing matched.",
    );
  } else {
    if (r.avg != null && r.avg < 0.02)
      warnings.push(
        `Average projection ${r.avg.toFixed(3)} is implausibly low — check that total_cube_ft / total_weight_lbs are populated.`,
      );
    if (r.max != null && r.max >= 1.5 && r.capped / r.count > 0.5)
      warnings.push(">50% of rows hit the 1.5 cap — full-truck targets are likely too small.");
    if (r.min != null && r.min > 0.9)
      warnings.push(
        `Minimum projection ${r.min.toFixed(3)} is suspiciously high — every day looks near-capacity.`,
      );
  }
  if (unmatched.length > 0)
    warnings.push(
      `Unmatched route codes: ${unmatched.join(", ")} — map or exclude them in Settings.`,
    );
  return warnings;
}

export const runP21SnapshotNow = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireLogisticsAdmin(context.userId);
    const startedAt = new Date();
    const result = await runP21Snapshot({ kind: "orders" });
    if (!result.ok) return { ...result, readout: null, warnings: [] as string[] };
    const readout = await buildSnapshotReadout(startedAt);
    const warnings = plausibilityWarnings(
      {
        avg: readout.projectedFracAvg,
        min: readout.projectedFracMin,
        max: readout.projectedFracMax,
        count: readout.rowsWithProjection,
        capped: readout.rowsAtCap_1_5,
      },
      result.unmatchedRouteCodes,
    );
    return { ...result, readout, warnings };
  });

export const runP21TransferSnapshotNow = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireLogisticsAdmin(context.userId);
    const startedAt = new Date();
    const result = await runP21Snapshot({ kind: "transfers" });
    if (!result.ok) return { ...result, readout: null, warnings: [] as string[] };
    const readout = await buildSnapshotReadout(startedAt);
    const warnings = plausibilityWarnings(
      {
        avg: readout.projectedFracAvg,
        min: readout.projectedFracMin,
        max: readout.projectedFracMax,
        count: readout.rowsWithProjection,
        capped: readout.rowsAtCap_1_5,
      },
      result.unmatchedRouteCodes,
    );
    return { ...result, readout, warnings };
  });

export const testP21Sql = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ sql: z.string().min(1).max(20000) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireLogisticsAdmin(context.userId);
    // Defense-in-depth: block anything that isn't a read-only SELECT/WITH/DECLARE.
    validateSelectSql(data.sql);
    // Column-alias smell test before we ship the query to the bridge.
    const textCheck = validateP21SqlText(data.sql, "orders");
    if (textCheck.errors.length > 0) {
      throw new Error(`Output contract failed: ${textCheck.errors.join(" ")}`);
    }
    const { result } = await runJob(
      "sql.select",
      { sql: stripLeadingSqlComments(data.sql), params: {}, slug: "truck-capacity-test" },
      60_000,
    );
    const rows = ((result as any)?.rows ?? []) as any[];
    // Runtime output-shape check against the actual sample. Surface as
    // findings (not a throw) so admins see column/type mismatches side-by-side
    // with the sample rows in the Test dialog.
    const outCheck = validateP21SqlOutput(rows, "orders");
    return {
      rowCount: rows.length,
      sample: rows.slice(0, 10),
      validation: {
        errors: [...textCheck.errors, ...outCheck.errors],
        warnings: [...textCheck.warnings, ...outCheck.warnings],
      },
    };
  });

export const testP21TransferSql = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ sql: z.string().min(1).max(20000) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireLogisticsAdmin(context.userId);
    validateSelectSql(data.sql);
    const textCheck = validateP21SqlText(data.sql, "transfers");
    if (textCheck.errors.length > 0) {
      throw new Error(`Output contract failed: ${textCheck.errors.join(" ")}`);
    }
    const { result } = await runJob(
      "sql.select",
      { sql: stripLeadingSqlComments(data.sql), params: {}, slug: "truck-capacity-transfer-test" },
      60_000,
    );
    const rows = ((result as any)?.rows ?? []) as any[];
    const outCheck = validateP21SqlOutput(rows, "transfers");
    return {
      rowCount: rows.length,
      sample: rows.slice(0, 10),
      validation: {
        errors: [...textCheck.errors, ...outCheck.errors],
        warnings: [...textCheck.warnings, ...outCheck.warnings],
      },
    };
  });

/* ================= UNMATCHED P21 ROUTE CODE MAPPING ================= */

// Aggregate recent unmatched codes from `activity_events` (populated by
// `runP21Snapshot`), plus the currently-ignored list, so admins can either
// assign a code to an internal route or hide it permanently.
export const listP21UnmatchedRouteCodes = createServerFn({ method: "GET" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireLogisticsAdmin(context.userId);
    const { data: events } = await supabaseAdmin
      .from("activity_events")
      .select("created_at, message, metadata")
      .eq("event_type", "truck_capacity.p21_snapshot")
      .order("created_at", { ascending: false })
      .limit(40);
    const { data: settings } = await supabaseAdmin
      .from("truck_capacity_settings")
      .select("*")
      .eq("singleton", true)
      .maybeSingle();
    const { data: routes } = await supabaseAdmin
      .from("truck_capacity_routes")
      .select("id, code, name, hub, p21_route_code")
      .order("hub", { ascending: true })
      .order("sort_order", { ascending: true });

    const ignored: string[] = ((settings as any)?.ignored_p21_route_codes ?? []) as string[];
    const ignoredSet = new Set(ignored.map((s) => String(s).trim().toLowerCase()).filter(Boolean));

    // Build a case-insensitive map of codes already claimed by some route so
    // we don't display codes an admin has already mapped in a later save.
    const claimed = new Set<string>();
    for (const r of routes ?? []) {
      if (r.code) claimed.add(String(r.code).toLowerCase());
      if (r.p21_route_code) {
        for (const p of String(r.p21_route_code).split(",")) {
          const k = p.trim().toLowerCase();
          if (k) claimed.add(k);
        }
      }
    }

    const agg = new Map<
      string,
      { code: string; count: number; lastSeen: string; kinds: Set<string> }
    >();
    for (const ev of events ?? []) {
      const meta = (ev as any).metadata ?? {};
      const kind = String(meta.kind ?? "orders");
      const codes: string[] = Array.isArray(meta.unmatched) ? meta.unmatched : [];
      for (const c of codes) {
        const raw = String(c ?? "").trim();
        if (!raw) continue;
        const key = raw.toLowerCase();
        if (claimed.has(key)) continue; // resolved by a later save
        const entry = agg.get(key) ?? {
          code: raw,
          count: 0,
          lastSeen: (ev as any).created_at,
          kinds: new Set(),
        };
        entry.count += 1;
        if (new Date((ev as any).created_at) > new Date(entry.lastSeen))
          entry.lastSeen = (ev as any).created_at;
        entry.kinds.add(kind);
        agg.set(key, entry);
      }
    }

    const unmatched = Array.from(agg.values())
      .map((e) => ({
        code: e.code,
        occurrences: e.count,
        last_seen: e.lastSeen,
        kinds: Array.from(e.kinds),
        ignored: ignoredSet.has(e.code.toLowerCase()),
      }))
      .sort((a, b) => b.occurrences - a.occurrences || a.code.localeCompare(b.code));

    return {
      unmatched,
      ignored,
      routes: (routes ?? []).map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        hub: r.hub,
        p21_route_code: r.p21_route_code,
      })),
    };
  });

// Append a P21 code to a route's comma-separated p21_route_code list.
// Case-insensitive dedupe. Also drops the code from the ignore list if
// present so a previously-ignored code can be reclassified.
export const assignP21RouteCode = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) =>
    z
      .object({
        code: z.string().min(1).max(64),
        routeId: z.string().uuid(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireLogisticsAdmin(context.userId);
    const code = data.code.trim();
    if (!code) throw new Error("code required");
    const { data: route, error: rErr } = await supabaseAdmin
      .from("truck_capacity_routes")
      .select("id, p21_route_code")
      .eq("id", data.routeId)
      .maybeSingle();
    if (rErr) throw new Error(rErr.message);
    if (!route) throw new Error("Route not found");
    const existing = String((route as any).p21_route_code ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const already = existing.some((e) => e.toLowerCase() === code.toLowerCase());
    const next = already ? existing : [...existing, code];
    const { error } = await supabaseAdmin
      .from("truck_capacity_routes")
      .update({ p21_route_code: next.join(",") } as any)
      .eq("id", data.routeId);
    if (error) throw new Error(error.message);

    // If it was ignored, remove it — assigning takes precedence.
    const { data: settings } = await supabaseAdmin
      .from("truck_capacity_settings")
      .select("*")
      .eq("singleton", true)
      .maybeSingle();
    const ignored: string[] = ((settings as any)?.ignored_p21_route_codes ?? []) as string[];
    const filtered = ignored.filter((c) => c.toLowerCase() !== code.toLowerCase());
    if (filtered.length !== ignored.length) {
      const { error: sErr } = await supabaseAdmin
        .from("truck_capacity_settings")
        .update({ ignored_p21_route_codes: filtered, updated_by: context.userId } as any)
        .eq("singleton", true);
      if (sErr) throw new Error(sErr.message);
    }

    await supabaseAdmin.from("activity_events").insert({
      event_type: "truck_capacity.route_code_mapped",
      entity_type: "truck_capacity_routes",
      entity_id: data.routeId,
      message: `Mapped P21 route code "${code}" to route ${data.routeId}.`,
      metadata: { code, route_id: data.routeId },
    });
    return { ok: true, alreadyAssigned: already };
  });

export const setP21RouteCodeIgnored = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) =>
    z
      .object({
        code: z.string().min(1).max(64),
        ignore: z.boolean(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireLogisticsAdmin(context.userId);
    const code = data.code.trim();
    if (!code) throw new Error("code required");
    const { data: settings } = await supabaseAdmin
      .from("truck_capacity_settings")
      .select("*")
      .eq("singleton", true)
      .maybeSingle();
    const current: string[] = ((settings as any)?.ignored_p21_route_codes ?? []) as string[];
    const lower = code.toLowerCase();
    const withoutIt = current.filter((c) => c.toLowerCase() !== lower);
    const next = data.ignore ? [...withoutIt, code] : withoutIt;
    const { error } = await supabaseAdmin
      .from("truck_capacity_settings")
      .update({ ignored_p21_route_codes: next, updated_by: context.userId } as any)
      .eq("singleton", true);
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("activity_events").insert({
      event_type: data.ignore
        ? "truck_capacity.route_code_ignored"
        : "truck_capacity.route_code_unignored",
      entity_type: "truck_capacity_settings",
      message: `${data.ignore ? "Ignored" : "Un-ignored"} P21 route code "${code}".`,
      metadata: { code },
    });
    return { ok: true };
  });

/* ================= CAPACITY COVERAGE REPORT ================= */

// How much of the P21 demand actually gets a projected_capacity_frac vs.
// falls through as null (because the route has no cube/weight/pallets
// full-truck target and est_pallets is NULL under Kevin's verified SQL).
// Powers the "Coverage" card in Settings so admins can see, per route,
// which targets to backfill next.
export const getTruckCapacityCoverage = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) =>
    z
      .object({
        days: z.number().int().min(1).max(365).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireAnyRole(context.userId);
    const days = data.days ?? 30;
    const since = new Date();
    since.setUTCDate(since.getUTCDate() - days);
    const sinceIso = since.toISOString().slice(0, 10);

    // Fetch every demand row in window (complete-or-throw paging).
    const { fetchAllRows } = await import("./supabase-fetch-all");
    const demand = await fetchAllRows<any>(
      () =>
        supabaseAdmin
          .from("truck_capacity_p21_demand")
          .select("route_id, projected_capacity_frac, ship_date", { count: "exact" })
          .gte("ship_date", sinceIso) as any,
      { label: "coverage truck_capacity_p21_demand", orderBy: [{ column: "id" }] },
    );

    const { data: routes, error: rErr } = await supabaseAdmin
      .from("truck_capacity_routes")
      .select(
        "id, code, name, hub, pallets_full_truck, cube_full_truck_ft3, weight_full_truck_lbs, active, sort_order",
      )
      .order("hub", { ascending: true })
      .order("sort_order", { ascending: true });
    if (rErr) throw new Error(rErr.message);

    type Agg = { rows: number; covered: number };
    const byRoute = new Map<string, Agg>();
    let totalRows = 0,
      totalCovered = 0;
    for (const d of demand ?? []) {
      totalRows += 1;
      const covered = (d as any).projected_capacity_frac != null;
      if (covered) totalCovered += 1;
      const a = byRoute.get((d as any).route_id) ?? { rows: 0, covered: 0 };
      a.rows += 1;
      if (covered) a.covered += 1;
      byRoute.set((d as any).route_id, a);
    }

    const perRoute = (routes ?? []).map((r) => {
      const a = byRoute.get(r.id) ?? { rows: 0, covered: 0 };
      const hasCube = r.cube_full_truck_ft3 != null;
      const hasWeight = r.weight_full_truck_lbs != null;
      const hasPallets = r.pallets_full_truck != null;
      const anyTarget = hasCube || hasWeight || hasPallets;
      return {
        id: r.id,
        code: r.code,
        name: r.name,
        hub: r.hub,
        active: r.active,
        rows: a.rows,
        covered: a.covered,
        pct: a.rows === 0 ? null : a.covered / a.rows,
        cube_full_truck_ft3: r.cube_full_truck_ft3 == null ? null : Number(r.cube_full_truck_ft3),
        weight_full_truck_lbs:
          r.weight_full_truck_lbs == null ? null : Number(r.weight_full_truck_lbs),
        pallets_full_truck: r.pallets_full_truck,
        has_cube: hasCube,
        has_weight: hasWeight,
        has_pallets: hasPallets,
        has_any_target: anyTarget,
      };
    });

    // Routes with demand but no cube AND no weight target — since Kevin's
    // verified SQL leaves est_pallets NULL, these are the routes that make
    // projected_capacity_frac null and are the highest-value backfill list.
    const missingCubeAndWeight = perRoute
      .filter((r) => r.rows > 0 && !r.has_cube && !r.has_weight)
      .sort((a, b) => b.rows - a.rows);

    // Routes with demand missing only one of cube/weight — less urgent but
    // useful to know so both can be filled from the same trailer assumption.
    const partialTargets = perRoute
      .filter((r) => r.rows > 0 && (r.has_cube || r.has_weight) && !(r.has_cube && r.has_weight))
      .sort((a, b) => b.rows - a.rows);

    // Routes with no demand rows in-window but no cube/weight either —
    // populate proactively before P21 starts sending demand.
    const noDemandNoTargets = perRoute
      .filter((r) => r.active && r.rows === 0 && !r.has_cube && !r.has_weight)
      .map((r) => ({ id: r.id, code: r.code, name: r.name, hub: r.hub }));

    return {
      window_days: days,
      totalRows,
      totalCovered,
      overallPct: totalRows === 0 ? null : totalCovered / totalRows,
      perRoute: perRoute.sort((a, b) => b.rows - a.rows),
      missingCubeAndWeight,
      partialTargets,
      noDemandNoTargets,
    };
  });

/* ============================ FORECAST BOARD ============================ */

// All-routes board (Joe's default landing view). Rep scoping is applied by the
// caller's route list; this returns every active route the caller may see.
export const getForecastBoard = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) =>
    z
      .object({
        routeIds: z.array(z.string().uuid()).max(500).optional(),
      })
      .parse(i ?? {}),
  )
  .handler(async ({ data, context }) => {
    await requireAnyRole(context.userId);
    const scope = await scopedRouteCodesFor(context.userId);
    let routeIds = data.routeIds;
    if (scope.scoped) {
      const { data: rs, error: rsErr } = await supabaseAdmin.from("truck_capacity_routes").select("id, code").limit(5000);
      if (rsErr) throw new Error("Couldn't load your route access. Try again.");
      const allowed = (rs ?? []).filter((r: any) => scope.codes?.has(String(r.code).toUpperCase())).map((r: any) => String(r.id));
      routeIds = (routeIds ?? allowed).filter((id) => allowed.includes(id));
      if (routeIds.length === 0) routeIds = ["00000000-0000-0000-0000-000000000000"];
    }
    const { computeForecastBoard } = await import("./truck-capacity/board");
    return computeForecastBoard({ routeIds });
  });

export const listRouteCutoffs = createServerFn({ method: "GET" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireAnyRole(context.userId);
    const { data, error } = await supabaseAdmin
      .from("route_cutoffs")
      .select("*")
      .order("route_id", { ascending: true })
      .order("sort_order", { ascending: true })
      .limit(2000);
    if (error) throw new Error(error.message);
    return { cutoffs: data ?? [] };
  });

const cutoffInput = z.object({
  id: z.string().uuid().optional(),
  route_id: z.string().uuid(),
  p21_code: z.string().max(40).nullable().optional(),
  cutoff_dow: z.number().int().min(0).max(6),
  cutoff_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  tz: z.string().min(3).max(64),
  run_dows: z.array(z.number().int().min(0).max(6)).max(7),
  run_days_label: z.string().max(200).nullable().optional(),
  driver_name: z.string().max(120).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  sort_order: z.number().int().min(0).max(100000).optional(),
  active: z.boolean().optional(),
});

export const upsertRouteCutoff = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => cutoffInput.parse(i))
  .handler(async ({ data, context }) => {
    await requireLogisticsAdmin(context.userId);
    const row = {
      ...data,
      p21_code: data.p21_code || null,
      run_days_label: data.run_days_label || null,
      driver_name: data.driver_name || null,
      notes: data.notes || null,
      sort_order: data.sort_order ?? 0,
      active: data.active ?? true,
    };
    const { data: saved, error } = await supabaseAdmin
      .from("route_cutoffs")
      .upsert(row)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { cutoff: saved };
  });

export const deleteRouteCutoff = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await requireLogisticsAdmin(context.userId);
    const { error } = await supabaseAdmin.from("route_cutoffs").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Freeze today's served forecasts for every active route into forecast_log. */
export const freezeForecastsNow = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireLogisticsAdmin(context.userId);
    const { freezeForecasts } = await import("./truck-capacity/freeze");
    return await freezeForecasts({ trigger: "manual", actorId: context.userId });
  });

/** Latest forecast-freeze activity event (for the Settings readout). */
export const getLastForecastFreeze = createServerFn({ method: "GET" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireAnyRole(context.userId);
    const { data } = await supabaseAdmin
      .from("activity_events")
      .select("id, created_at, message, metadata")
      .eq("event_type", "truck_capacity.forecasts_frozen")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return {
      last: data
        ? {
            created_at: data.created_at,
            trigger: (data.metadata as any)?.trigger ?? null,
            rows_inserted: (data.metadata as any)?.rows_inserted ?? null,
            routes: (data.metadata as any)?.routes ?? null,
          }
        : null,
    };
  });

/**
 * Forecast vs actual — scores the LOGGED predictions in truck_capacity_forecast_log
 * against the imported actuals in truck_capacity_runs. Read-only.
 *
 * Distinct from getTruckAccuracy, which reports holdout backtest MAE from
 * truck_capacity_model_versions. Do not conflate the two.
 *
 * Actual for a (route, date) = avg(capacity_frac) across all run_seq rows for that
 * route-day, so a route with a Run 2 is averaged rather than double-counted or dropped.
 * Join is strict on (route_id, forecast_date = run_date): no date fuzzing.
 */
export const getForecastVsActual = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) =>
    z.object({ days: z.number().int().min(1).max(3650).optional() }).parse(i ?? {}),
  )
  .handler(async ({ data, context }) => {
    await requireAnyRole(context.userId);
    const { actualsByRouteDay, summarize } = await import("./truck-capacity/score");
    const days = data.days ?? 365;
    const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

    const { fetchAllRows } = await import("./supabase-fetch-all");
    const [logRows, runRows] = await Promise.all([
      fetchAllRows<any>(
        () =>
          supabaseAdmin
            .from("truck_capacity_forecast_log")
            .select(
              "route_id, forecast_date, made_on, predicted, served, method, p21_guard_applied",
              { count: "exact" },
            )
            .gte("forecast_date", since) as any,
        {
          label: "getForecastVsActual forecast_log",
          orderBy: [{ column: "forecast_date" }, { column: "id" }],
          concurrency: 4,
        },
      ),
      fetchAllRows<any>(
        () =>
          supabaseAdmin
            .from("truck_capacity_runs")
            .select("route_id, run_date, capacity_frac", { count: "exact" })
            // No-run markers (NULL capacity) are not actuals — exclude from scoring.
            .not("capacity_frac", "is", null)
            .gte("run_date", since) as any,
        { label: "getForecastVsActual runs", orderBy: [{ column: "run_date" }, { column: "id" }] },
      ),
    ]);

    // One row per (route, forecast_date, made_on): once more than one method is
    // logged for a key, scoring every row would double-count the same forecast.
    const { dedupeLogRows } = await import("./truck-capacity/forecast-log");
    const logs = dedupeLogRows(logRows);
    const runs = runRows;
    const actuals = actualsByRouteDay(runs as any);

    const scored = logs
      .map((l: any) => {
        const actual = actuals.get(`${l.route_id}|${l.forecast_date}`);
        if (actual == null || l.served == null) return null;
        return {
          routeId: l.route_id as string,
          forecastDate: l.forecast_date as string,
          madeOn: l.made_on as string,
          served: Number(l.served),
          predicted: l.predicted == null ? null : Number(l.predicted),
          actual,
          guard: !!l.p21_guard_applied,
          method: l.method as string | null,
        };
      })
      .filter(Boolean) as Array<any>;

    const summary = summarize(scored);

    const maxForecastDate = logs.length ? logs[logs.length - 1]!.forecast_date : null;
    const maxRunDate = runs.reduce<string | null>(
      (m, r: any) => (m && m >= r.run_date ? m : r.run_date),
      null,
    );

    const { data: routes } = await supabaseAdmin
      .from("truck_capacity_routes")
      .select("id, code, hub");
    const routeMap = new Map((routes ?? []).map((r: any) => [r.id, { code: r.code, hub: r.hub }]));

    return {
      since,
      coverage: {
        loggedRows: logs.length,
        scoredRows: scored.length,
        unscoredRows: logs.length - scored.length,
        routesScored: summary.byRoute.length,
        routesLogged: new Set(logs.map((l: any) => l.route_id)).size,
        maxRunDate,
        maxForecastDate,
      },
      overall: summary.overall,
      byBucket: summary.byBucket,
      byRoute: summary.byRoute.map((r: any) => ({
        ...r,
        code: routeMap.get(r.routeId)?.code ?? r.routeId.slice(0, 8),
        hub: routeMap.get(r.routeId)?.hub ?? null,
      })),
    };
  });

/* ===================== FORECAST VS TRACKER (WP-2) ===================== */

const fvtInput = z.object({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  madeOnFrom: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  includeSpecial: z.boolean().optional(),
  hub: z.string().max(64).nullable().optional(),
});

/** Routes this caller may see: everything for ops/admin roles, own routes for a rep. */
async function scopedRouteCodesFor(
  userId: string,
): Promise<{ scoped: boolean; repCode: string | null; codes: Set<string> | null }> {
  const full = await hasAnyRoleSrv(userId, [
    "admin",
    "ops_logistics_admin",
    "ops_logistics",
    "ops_orders",
    "ops_reports",
  ]);
  if (full) return { scoped: false, repCode: null, codes: null };
  const { data: profile, error: profileErr } = await supabaseAdmin
    .from("profiles")
    .select("sales_rep_code")
    .eq("id", userId)
    .maybeSingle();
  if (profileErr) throw new Error("Couldn't load your route access. Try again.");
  const isRep = await hasAnyRoleSrv(userId, ["sales_rep"]);
  const repCode = isRep && (profile as any)?.sales_rep_code
    ? String((profile as any).sales_rep_code)
        .trim()
        .toUpperCase()
    : null;
  if (!repCode) return { scoped: true, repCode: null, codes: new Set<string>() };
  const { data: maps, error: mapsErr } = await supabaseAdmin
    .from("route_salespeople")
    .select("route_code, rep_code, active")
    .limit(10000);
  if (mapsErr) throw new Error("Couldn't load your route access. Try again.");
  const codes = new Set<string>(
    (maps ?? [])
      .filter((m: any) => m.active && String(m.rep_code).toUpperCase() === repCode)
      .map((m: any) => String(m.route_code).toUpperCase()),
  );
  return { scoped: true, repCode, codes };
}

/**
 * Reconcile the forecast Nelson HAD AT CUTOFF against the capacity the branches
 * logged in the tracker, per route-day, then roll up to route-weeks. Read-only.
 *
 * Deliberately distinct from getForecastVsActual, which scores every logged
 * prediction at every lead time. Here there is exactly one forecast per
 * route-day: the one a dispatcher could have acted on.
 */
export async function buildForecastVsTracker(input: z.infer<typeof fvtInput>, userId: string) {
  type TrackerActual = {
    route_id: string;
    run_date: string;
    capacity_frac: number | null;
    missing_from_sheet: boolean | null;
  };
  const acc = await import("./truck-capacity/accuracy");
  const { dedupeLogRows } = await import("./truck-capacity/forecast-log");

  // Default window: the Sunday 8 weeks before this week's Sunday, through today.
  const todayISO = new Date().toISOString().slice(0, 10);
  const thisSunday = acc.weekStartSunday(todayISO);
  const from =
    input.from ??
    acc.weekStartSunday(
      new Date(Date.parse(`${thisSunday}T00:00:00Z`) - 7 * 7 * 86_400_000)
        .toISOString()
        .slice(0, 10),
    );
  const to = input.to ?? todayISO;
  const madeOnFrom = input.madeOnFrom ?? acc.ACCURACY_DEFAULT_MADE_FROM;
  const includeSpecial = input.includeSpecial ?? false;
  const hubFilter = input.hub && input.hub !== "all" ? input.hub : null;

  const scope = await scopedRouteCodesFor(userId);

  const { fetchAllRows } = await import("./supabase-fetch-all");
  // runs and forecast_log exceed PostgREST's 1,000-row cap; page them with a
  // stable order so .range() windows neither skip nor repeat rows.
  const [routeRes, runRows, logRows, cutRes] = await Promise.all([
    supabaseAdmin
      .from("truck_capacity_routes")
      .select("id, code, name, hub, active, sort_order")
      .limit(2000),
    fetchAllRows<TrackerActual>(
      () =>
        supabaseAdmin
          .from("truck_capacity_runs")
          .select("route_id, run_date, capacity_frac, missing_from_sheet", { count: "exact" })
          // No-run markers (NULL capacity) are not tracker actuals — exclude them.
          .not("capacity_frac", "is", null)
          .gte("run_date", from)
          .lte("run_date", to) as any,
      {
        label: "scoreboard truck_capacity_runs",
        orderBy: [
          { column: "route_id" },
          { column: "run_date" },
          { column: "run_seq" },
          { column: "id" },
        ],
      },
    ),
    // (route_id, forecast_date, made_on) is NOT unique (method is part of the key): id tail.
    fetchAllRows<any>(
      () =>
        supabaseAdmin
          .from("truck_capacity_forecast_log")
          .select(
            "route_id, forecast_date, made_on, predicted, served, method, p21_guard_applied",
            { count: "exact" },
          )
          .gte("forecast_date", from)
          .lte("forecast_date", to)
          .gte("made_on", madeOnFrom) as any,
      {
        label: "scoreboard truck_capacity_forecast_log",
        orderBy: [
          { column: "route_id" },
          { column: "forecast_date" },
          { column: "made_on" },
          { column: "id" },
        ],
        concurrency: 4,
      },
    ),
    supabaseAdmin
      .from("route_cutoffs")
      .select("route_id, cutoff_dow, cutoff_time, tz, run_dows, active")
      .eq("active", true)
      .limit(5000),
  ]);
  for (const r of [routeRes, cutRes]) if (r.error) throw new Error(r.error.message);
  const runRes = { data: runRows };
  const logRes = { data: logRows };

  const routes = (routeRes.data ?? [])
    .filter((r: any) => r.active)
    .filter((r: any) => includeSpecial || !acc.isSpecialRoute(String(r.code)))
    .filter((r: any) => !hubFilter || r.hub === hubFilter)
    .filter((r: any) => !scope.codes || scope.codes.has(String(r.code).toUpperCase()));
  const routeById = new Map(routes.map((r: any) => [r.id, r]));

  const cutoffsByRoute = new Map<string, any[]>();
  for (const c of cutRes.data ?? []) {
    cutoffsByRoute.set(c.route_id, [
      ...(cutoffsByRoute.get(c.route_id) ?? []),
      {
        cutoff_dow: Number(c.cutoff_dow),
        cutoff_time: c.cutoff_time,
        tz: c.tz,
        run_dows: (c.run_dows ?? []).map(Number),
        active: c.active !== false,
      },
    ]);
  }

  // Actuals: avg(capacity_frac) across run_seq for the route-day.
  const actualAcc = new Map<
    string,
    { sum: number; n: number; missing: boolean; invalid: boolean }
  >();
  for (const r of runRes.data ?? []) {
    if (!routeById.has(r.route_id)) continue;
    if (r.capacity_frac == null || !Number.isFinite(Number(r.capacity_frac))) continue;
    const k = `${r.route_id}|${r.run_date}`;
    const cur = actualAcc.get(k) ?? { sum: 0, n: 0, missing: false, invalid: false };
    cur.sum += Number(r.capacity_frac);
    cur.n += 1;
    cur.missing ||= r.missing_from_sheet === true;
    cur.invalid ||= Number(r.capacity_frac) < 0 || Number(r.capacity_frac) > 1;
    actualAcc.set(k, cur);
  }

  // Deduped log rows keyed by route|forecast_date.
  const logs = dedupeLogRows((logRes.data ?? []) as any[]);
  const logByKey = new Map<string, any[]>();
  for (const l of logs as any[]) {
    const k = `${l.route_id}|${l.forecast_date}`;
    logByKey.set(k, [...(logByKey.get(k) ?? []), l]);
  }

  const rows: any[] = [];
  const strictRows: Array<
    import("./truck-capacity/accuracy").ScoredRun & {
      cutoff_date: string;
      cutoff_bound_utc: string | null;
      made_on: string;
    }
  > = [];
  const exclusions: Record<string, number> = {};
  let unscoredNoForecast = 0;
  const lastActualByHub: Record<string, string> = {};

  for (const [key, agg] of actualAcc) {
    const [routeId, runDate] = key.split("|") as [string, string];
    const route: any = routeById.get(routeId);
    if (!route) continue;
    const hub = route.hub ?? "";
    if (!lastActualByHub[hub] || runDate > lastActualByHub[hub]!) lastActualByHub[hub] = runDate;

    const actual = agg.sum / agg.n;
    const { cutoffDate, cutoffKnown } = acc.cutoffDateForRun(
      runDate,
      cutoffsByRoute.get(routeId) ?? [],
    );
    const cutoffAtUtc = acc.strictCutoffInstantForRun(runDate, cutoffsByRoute.get(routeId) ?? []);
    const strict = acc.strictComparison({
      runs: agg.n,
      actual: agg.invalid ? NaN : actual,
      missingFromSheet: agg.missing,
      cutoffKnown,
      cutoffDate,
      cutoffAtUtc,
      runDate,
      logs: logByKey.get(key) ?? [],
    });
    if (strict.reason) exclusions[strict.reason] = (exclusions[strict.reason] ?? 0) + 1;
    if (strict.picked) {
      const forecast = Number(strict.picked.row.served);
      strictRows.push({
        hub: route.hub ?? null,
        route_id: routeId,
        code: route.code,
        run_date: runDate,
        week_start: acc.weekStartSunday(runDate),
        cutoff_date: cutoffDate,
        cutoff_bound_utc: cutoffAtUtc,
        made_on: strict.picked.madeOn,
        forecast,
        actual,
        variance: forecast - actual,
      });
    }
    const picked = acc.pickForecastAtCutoff(logByKey.get(key) ?? [], cutoffDate, runDate);
    if (!picked) {
      unscoredNoForecast += 1;
      continue;
    }
    const forecast = Number(picked.row.served);
    rows.push({
      hub: route.hub ?? null,
      route_id: routeId,
      code: route.code,
      name: route.name,
      run_date: runDate,
      week_start: acc.weekStartSunday(runDate),
      cutoff_date: cutoffDate,
      cutoff_known: cutoffKnown,
      cutoff_bound_utc: cutoffAtUtc,
      made_on: picked.madeOn,
      lead_days: picked.leadDays,
      after_cutoff: picked.afterCutoff,
      forecast,
      actual,
      variance: forecast - actual,
      method: picked.row.method ?? null,
      guard: !!picked.row.p21_guard_applied,
      runs: agg.n,
      total_truck_equivalents: agg.invalid ? null : agg.sum,
      strict_eligible: strict.picked != null,
      strict_forecast: strict.picked?.row.served ?? null,
      strict_made_on: strict.picked?.madeOn ?? null,
      strict_exclusion: strict.reason,
      missing_from_sheet: agg.missing,
    });
  }

  rows.sort(
    (a, b) => a.run_date.localeCompare(b.run_date) || String(a.code).localeCompare(String(b.code)),
  );
  const aggregates = acc.aggregate(rows as any);

  // Every hub with an active in-scope route gets a row, even with 0 scored runs.
  const hubNames = acc.sortHubs(
    Array.from(
      new Set<string>([
        ...routes.map((r: any) => String(r.hub ?? "")),
        ...rows.map((r) => String(r.hub ?? "")),
      ]),
    ).filter(Boolean),
  );
  const readiness = {
    gate: acc.READINESS_GATE,
    overall: acc.readinessRow("All hubs", aggregates.overall),
    byHub: hubNames.map((h) =>
      acc.readinessRow(
        h,
        acc.metricsOf(rows.filter((r) => (r.hub ?? "") === h).map((r) => r.variance)),
      ),
    ),
  };

  const madeOns = (logs as any[]).map((l) => l.made_on).sort();

  return {
    window: { from, to, madeOnFrom, includeSpecial, hub: hubFilter },
    rows,
    ...aggregates,
    readiness,
    comparisonUnit:
      "Legacy: mean recorded departure occupancy per route-day; strict: timing eligibility for one recorded departure. Legacy actual units and departure completeness remain unverified.",
    strict: {
      rows: strictRows,
      ...acc.aggregate(strictRows),
      readiness: acc.readinessRow("All hubs", acc.aggregate(strictRows).overall),
      coverage: {
        eligible: strictRows.length,
        denominator: actualAcc.size,
        excluded: actualAcc.size - strictRows.length,
        exclusions,
      },
      limitation:
        "Forecast dates are America/Chicago days. Eligibility requires their latest possible instant to precede the current route cutoff in its timezone. Cutoff gaps or missing time/zone are excluded; DST folds use the earlier instant. Historical cutoff changes, legacy actual units and departure completeness remain unverified; range and timing checks cannot detect historical scaling or collapsed departures.",
    },
    coverage: {
      routeDaysWithActuals: actualAcc.size,
      scored: rows.length,
      unscoredNoForecast,
      lastActualByHub,
      firstMadeOn: madeOns[0] ?? null,
      lastMadeOn: madeOns[madeOns.length - 1] ?? null,
      scoped: scope.scoped,
      repCode: scope.repCode,
      routesInScope: routes.length,
      runRowsFetched: runRows.length,
      logRowsFetched: logRows.length,
    },
  };
}

export const getForecastVsTracker = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => fvtInput.parse(i ?? {}))
  .handler(async ({ data, context }) => buildForecastVsTracker(data, context.userId));

/** Excel export of the same reconciliation, in whole percentage points. */
export const exportForecastVsTracker = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => fvtInput.parse(i ?? {}))
  .handler(async ({ data, context }) => {
    const res = await buildForecastVsTracker(data, context.userId);
    const accMod = await import("./truck-capacity/accuracy");
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const P = (v: number | null | undefined, d = 0) =>
      v == null || !Number.isFinite(Number(v)) ? null : Number((Number(v) * 100).toFixed(d));

    const s = wb.addWorksheet("Summary");
    s.columns = [{ width: 34 }, { width: 22 }];
    const put = (a: string, b: any = "") => s.addRow([a, b]);
    put("Forecast vs Tracker");
    put("Run window", `${res.window.from} to ${res.window.to}`);
    put("Forecasts made on or after", res.window.madeOnFrom);
    put("Special-run lanes included", res.window.includeSpecial ? "Yes" : "No");
    put("Hub", res.window.hub ?? "All hubs");
    put("");
    put("Legacy scored route-days", res.overall.n);
    put("Comparison units", res.comparisonUnit);
    put(
      "Strict eligible / actual route-days",
      `${res.strict.coverage.eligible} / ${res.strict.coverage.denominator}`,
    );
    put("Strict hits within 10 points", res.strict.overall.within10N);
    put("Strict exclusions", JSON.stringify(res.strict.coverage.exclusions));
    put("Strict timing limitation", res.strict.limitation);
    put("Route-days with tracker actuals", res.coverage.routeDaysWithActuals);
    put("Route-days with no usable forecast", res.coverage.unscoredNoForecast);
    put("Tracker rows fetched", res.coverage.runRowsFetched);
    put("Logged forecasts fetched", res.coverage.logRowsFetched);
    put("Typical miss (pts)", P(res.overall.mae, 1));
    put("Lean (pts, + = Nelson high)", P(res.overall.bias, 1));
    put("Within 10 pts (%)", P(res.overall.within10, 0));
    put("Within 15 pts (%)", P(res.overall.within15, 0));
    put("Within 20 pts (%)", P(res.overall.within20, 0));
    put("Within 5 pts (%)", P(res.overall.within5, 0));
    put("Within 5 pts (runs)", res.overall.within5N);
    put("Within 10 pts (runs)", res.overall.within10N);
    put("Readiness gate", res.readiness.gate.label);
    put("Gate status (all hubs)", accMod.READINESS_LABEL[res.readiness.overall.at10.status]);
    put("Route-week miss (pts)", P(res.weekLevel.mae, 1));
    put("Route-weeks with 2+ runs", res.weekLevel.n);
    put("");
    put("How to read");
    put("Capacity is a percent of a full truck.");
    put("A point is one percentage point of that scale.");
    put("Forecast 60 / tracker 77 = 17 points low.");
    put("Forecast at cutoff = last forecast recorded on or before the route's order cutoff.");
    s.getRow(1).font = { bold: true };

    const rd = wb.addWorksheet("Readiness by hub");
    rd.columns = [
      { header: "Hub", key: "hub", width: 14 },
      { header: "Scored runs", key: "n", width: 12 },
      { header: "Within 5 pts (runs)", key: "w5n", width: 18 },
      { header: "Within 5 pts (%)", key: "w5", width: 16 },
      { header: "Within 10 pts (runs)", key: "w10n", width: 19 },
      { header: "Within 10 pts (%)", key: "w10", width: 17 },
      { header: "Gate at 10 pts", key: "g10", width: 20 },
      { header: "Gate at 5 pts", key: "g5", width: 20 },
    ];
    rd.getRow(1).font = { bold: true };
    for (const h of [...res.readiness.byHub, res.readiness.overall]) {
      const row = rd.addRow({
        hub: h.hub,
        n: h.n,
        w5n: h.within5N,
        w5: P(h.within5, 0),
        w10n: h.within10N,
        w10: P(h.within10, 0),
        g10: accMod.READINESS_LABEL[h.at10.status],
        g5: accMod.READINESS_LABEL[h.at5.status],
      });
      if (h === res.readiness.overall) row.font = { bold: true };
    }

    const rw = wb.addWorksheet("Route-Weeks");
    rw.columns = [
      { header: "Hub", key: "hub", width: 14 },
      { header: "Route", key: "code", width: 16 },
      { header: "Week of", key: "week", width: 12 },
      { header: "Days scored", key: "days", width: 12 },
      { header: "Forecast %", key: "f", width: 12 },
      { header: "Tracker %", key: "t", width: 12 },
      { header: "Variance pts", key: "v", width: 13 },
      { header: "Typical miss pts", key: "m", width: 16 },
    ];
    rw.getRow(1).font = { bold: true };
    for (const w of res.routeWeeks) {
      rw.addRow({
        hub: w.hub ?? "",
        code: w.code,
        week: w.week_start,
        days: w.days,
        f: P(w.forecastMean),
        t: P(w.actualMean),
        v: P(w.varianceMean),
        m: P(w.mae),
      });
    }

    const rs = wb.addWorksheet("Runs");
    rs.columns = [
      { header: "Hub", key: "hub", width: 14 },
      { header: "Route", key: "code", width: 16 },
      { header: "Run date", key: "run", width: 12 },
      { header: "Cutoff date", key: "cut", width: 12 },
      { header: "Forecast made on", key: "made", width: 17 },
      { header: "Lead days", key: "lead", width: 11 },
      { header: "Forecast %", key: "f", width: 12 },
      { header: "Tracker %", key: "t", width: 12 },
      { header: "Variance pts", key: "v", width: 13 },
      { header: "Method", key: "method", width: 10 },
      { header: "P21 guard", key: "guard", width: 11 },
      { header: "After cutoff", key: "after", width: 13 },
      { header: "Departures", key: "departures", width: 12 },
      { header: "Total truck equivalents", key: "total", width: 23 },
      { header: "Strict exclusion", key: "excluded", width: 30 },
    ];
    rs.getRow(1).font = { bold: true };
    for (const r of res.rows as any[]) {
      rs.addRow({
        hub: r.hub ?? "",
        code: r.code,
        run: r.run_date,
        cut: r.cutoff_known ? r.cutoff_date : `${r.cutoff_date} (est)`,
        made: r.made_on,
        lead: r.lead_days,
        f: P(r.forecast),
        t: P(r.actual),
        v: P(r.variance),
        method: r.method ?? "",
        guard: r.guard ? "Yes" : "",
        after: r.after_cutoff ? "Yes" : "",
        departures: r.runs,
        total: r.total_truck_equivalents,
        excluded: r.strict_exclusion ?? "Eligible",
      });
    }

    const strictSheet = wb.addWorksheet("Strict route-days");
    strictSheet.addRow([
      "Route",
      "Run date",
      "Cutoff date",
      "Conservative cutoff bound (UTC)",
      "Forecast made on (Central date)",
      "Forecast %",
      "Actual %",
      "Variance pts",
    ]);
    strictSheet.getRow(1).font = { bold: true };
    for (const r of res.strict.rows)
      strictSheet.addRow([
        r.code,
        r.run_date,
        r.cutoff_date,
        r.cutoff_bound_utc,
        r.made_on,
        P(r.forecast),
        P(r.actual),
        P(r.variance),
      ]);

    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    return {
      base64: buf.toString("base64"),
      filename: `forecast-vs-tracker-${new Date().toISOString().slice(0, 10)}.xlsx`,
    };
  });

/** Read-only fixed scoreboard v1. The shadow median appears ONLY here, labeled as shadow; it is never served. */
export const getTruckScoreboardV1 = createServerFn({ method: "GET" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireAnyRole(context.userId);
    const { data, error } = await supabaseAdmin.from("tc_scoreboard_v1").select("*").limit(200);
    if (error) throw new Error(error.message);
    return { rows: data ?? [] };
  });
