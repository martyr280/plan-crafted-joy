// Server functions for the Samsara Route Dispatch UI (build 2).
//
// Read = logistics or admin. Write = admin or ops_logistics_admin.
// Shadow mode is enforced HERE as well as in the UI: a push for a route that is
// not in settings.enabledRouteIds is refused server-side, because a disabled
// Push button is UX, not a security boundary.

import { createServerFn } from "@tanstack/react-start";
import { denyLegacyBranchAccess } from "@/lib/branch-guard";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { nextCutoff, type RouteCutoff } from "@/lib/truck-capacity/cutoffs";
import { parseSequencePaste } from "@/lib/dispatch/paste";
import { normalizeCity, normalizeState, rankCandidates } from "@/lib/dispatch/address-match";
import { p21CodesOf, cutoffsForCode } from "@/lib/dispatch/p21-codes";

const db = () => supabaseAdmin as any;

const VIEWER_ROLES = ["admin", "ops_logistics", "ops_logistics_admin"] as const;
const WRITER_ROLES = ["admin", "ops_logistics_admin"] as const;

async function hasAnyRoleSrv(userId: string, roles: readonly string[]): Promise<boolean> {
  for (const role of roles) {
    const { data } = await supabaseAdmin.rpc("has_role", { _user_id: userId, _role: role as any });
    if (data) return true;
  }
  return false;
}

async function requireViewer(userId: string) {
  if (!(await hasAnyRoleSrv(userId, VIEWER_ROLES))) throw new Error("Logistics or admin role required");
}

async function requireWriter(userId: string) {
  if (!(await hasAnyRoleSrv(userId, WRITER_ROLES))) throw new Error("Admin or logistics admin role required");
}

async function requireAdmin(userId: string) {
  if (!(await hasAnyRoleSrv(userId, ["admin"]))) throw new Error("Admin role required");
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/* ------------------------------------------------------------- runs board */

export const listDispatchRuns = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireViewer(context.userId);
    const { getDispatchSettings } = await import("@/lib/dispatch.server");
    const settings = await getDispatchSettings();

    const [routeRes, cutoffRes, runRes] = await Promise.all([
      db()
        .from("truck_capacity_routes")
        .select(
          "id, code, name, hub, p21_route_code, pallets_full_truck, cube_full_truck_ft3, active, sort_order",
        )
        .eq("active", true)
        .limit(1000),
      db().from("route_cutoffs").select("*").eq("active", true).limit(2000),
      db().from("dispatch_runs").select("*").gte("run_date", todayIso()).order("run_date", { ascending: true }).limit(1000),
    ]);
    if (routeRes.error) throw new Error(`Dispatch routes unavailable: ${routeRes.error.message}`);
    if (cutoffRes.error)
      throw new Error(`Dispatch cutoffs unavailable: ${cutoffRes.error.message}`);
    if (runRes.error) throw new Error(`Dispatch runs unavailable: ${runRes.error.message}`);
    const routes = routeRes.data;
    const cutoffs = cutoffRes.data;
    const runs = runRes.data;

    const { loadRunExceptions } = await import("@/lib/dispatch.server");
    const { runFlag } = await import("@/lib/dispatch/run-exceptions");
    const { rehydrateDispatchPallets } = await import("@/lib/dispatch/pallets");
    const { fetchAllRows } = await import("./supabase-fetch-all");
    const runIds = (runs ?? []).map((x: { id: string }) => x.id);
    const stopCubes = runIds.length
      ? await fetchAllRows<{
          dispatch_run_id: string;
          est_cube_ft: number | null;
          est_pallets: number | null;
        }>(
          () =>
            db()
              .from("dispatch_stops")
              .select("dispatch_run_id, est_cube_ft, est_pallets", { count: "exact" })
              .in("dispatch_run_id", runIds),
          { orderBy: [{ column: "created_at" }, { column: "id" }], label: "dispatch stop cubes" },
        )
      : [];
    const cubesByRun = new Map<
      string,
      { est_cube_ft: number | null; est_pallets: number | null }[]
    >();
    for (const stop of stopCubes) {
      const list = cubesByRun.get(stop.dispatch_run_id) ?? [];
      list.push(stop);
      cubesByRun.set(stop.dispatch_run_id, list);
    }
    const exceptions = await loadRunExceptions((routes ?? []).flatMap((r: any) => p21CodesOf(r)));
    const now = new Date();
    const cutoffsByRoute = new Map<string, RouteCutoff[]>();
    for (const c of (cutoffs ?? []) as RouteCutoff[]) {
      const list = cutoffsByRoute.get(c.route_id) ?? [];
      list.push(c);
      cutoffsByRoute.set(c.route_id, list);
    }

    const rows = (routes ?? []).map((r: any) => {
      const list = cutoffsByRoute.get(r.id) ?? [];
      const next = list.length ? nextCutoff(list, now) : null;
      const codes = p21CodesOf(r);
      return {
        routeId: r.id as string,
        code: r.code as string,
        name: r.name as string,
        hub: (r.hub as string) ?? "Unassigned",
        p21RouteCode: r.p21_route_code as string | null,
        palletsFullTruck: r.pallets_full_truck as number | null,
        enabled: (settings.enabledRouteIds ?? []).includes(r.id),
        autoPush: (settings.autoPushRouteIds ?? []).includes(r.id),
        cutoff: next
          ? {
              label: next.label,
              timeLabel: next.timeLabel,
              atUtc: next.atUtc.toISOString(),
              fired: next.atUtc.getTime() <= now.getTime(),
              runDates: next.runDates,
              daysAway: next.daysAway,
            }
          : null,
        runs: (runs ?? [])
          .filter((x: { route_id: string }) => x.route_id === r.id)
          .map(
            (x: {
              id: string;
              run_date: string;
              run_seq: number;
              status: string;
              stops_total: number | null;
              stops_held: number | null;
              orders_total: number | null;
              est_cube_ft: number | null;
              est_weight_lbs: number | null;
              lock_at: string | null;
              pushed_at: string | null;
              samsara_route_id: string | null;
              error: string | null;
            }) => {
              const fresh = rehydrateDispatchPallets(cubesByRun.get(x.id) ?? [], {
                cubeFullTruckFt3: r.cube_full_truck_ft3,
                palletsFullTruck: r.pallets_full_truck,
              });
              return {
                id: x.id as string,
                runDate: x.run_date as string,
                runSeq: x.run_seq as number,
                status: x.status as string,
                stopsTotal: Number(x.stops_total ?? 0),
                stopsHeld: Number(x.stops_held ?? 0),
                ordersTotal: Number(x.orders_total ?? 0),
                estPallets: fresh.total.total,
                palletStatus: fresh.total.status,
                palletKnown: fresh.total.known,
                estCubeFt: Number(x.est_cube_ft ?? 0),
                estWeightLbs: Number(x.est_weight_lbs ?? 0),
                lockAt: x.lock_at as string | null,
                pushedAt: x.pushed_at as string | null,
                samsaraRouteId: x.samsara_route_id as string | null,
                error: x.error as string | null,
                exception: codes.map((code) => runFlag(
                  exceptions,
                  code,
                  String(x.run_date).slice(0, 10),
                  cutoffsForCode(list, code),
                )).find((flag) => flag !== null) ?? null,
              };
            },
          ),
      };
    });

    rows.sort((a: any, b: any) => a.hub.localeCompare(b.hub) || a.code.localeCompare(b.code));
    return { rows, settings, viewAvailable: settings.viewAvailable };
  });

export const getDispatchRun = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ runId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await requireViewer(context.userId);
    const { data: run, error: runErr } = await db()
      .from("dispatch_runs")
      .select("*")
      .eq("id", data.runId)
      .maybeSingle();
    if (runErr) throw new Error(`Dispatch run unavailable: ${runErr.message}`);
    if (!run) throw new Error("Dispatch run not found");
    const { fetchAllRows } = await import("./supabase-fetch-all");
    const stops = await fetchAllRows<{ est_cube_ft: number | null; est_pallets: number | null }>(
      () =>
        db()
          .from("dispatch_stops")
          .select("*", { count: "exact" })
          .eq("dispatch_run_id", data.runId),
      { orderBy: [{ column: "position" }, { column: "id" }], label: "dispatch run detail stops" },
    );
    const { data: route, error: routeErr } = await db()
      .from("truck_capacity_routes")
      .select("id, code, name, hub, pallets_full_truck, cube_full_truck_ft3")
      .eq("id", run.route_id)
      .maybeSingle();
    if (routeErr) throw new Error(`Route pallet capacity unavailable: ${routeErr.message}`);
    const { rehydrateDispatchPallets } = await import("@/lib/dispatch/pallets");
    const fresh = rehydrateDispatchPallets(stops, {
      cubeFullTruckFt3: route?.cube_full_truck_ft3,
      palletsFullTruck: route?.pallets_full_truck,
    });
    const { getDispatchSettings, loadRunExceptions } = await import("@/lib/dispatch.server");
    const { runFlag } = await import("@/lib/dispatch/run-exceptions");
    const settings = await getDispatchSettings();
    const { data: rt } = await db().from("truck_capacity_routes").select("code, p21_route_code").eq("id", run.route_id).maybeSingle();
    const codes = p21CodesOf(rt ?? { code: run.route_code });
    const { data: cuts } = await db().from("route_cutoffs").select("*").eq("route_id", run.route_id).eq("active", true).limit(200);
    const exceptions = await loadRunExceptions(codes);
    const exception = codes.map((code) => runFlag(exceptions, code, String(run.run_date).slice(0, 10), cutoffsForCode(cuts ?? [], code))).find((flag) => flag !== null) ?? null;
    return {
      exception,
      run: {
        ...run,
        est_pallets: fresh.total.total,
        est_pallets_status: fresh.total.status,
        est_pallets_known: fresh.total.known,
      },
      route,
      stops: fresh.stops,
      enabled: (settings.enabledRouteIds ?? []).includes(String(run.route_id)),
      locked: run.lock_at ? Date.now() >= Date.parse(run.lock_at) : false,
    };
  });

export const buildRunNow = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ routeId: z.string().uuid(), runDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).parse(i))
  .handler(async ({ data, context }) => {
    await requireWriter(context.userId);
    const { buildDispatchPlanForRun } = await import("@/lib/dispatch.server");
    const res = await buildDispatchPlanForRun(data.routeId, data.runDate);
    if (!res.ok) return { ok: false as const, error: res.error };
    return {
      ok: true as const,
      runIds: res.runIds,
      runs: res.plan.runs.map((r) => ({ runDate: r.runDate, ...r.totals })),
      skipped: res.skipped,
    };
  });

export const approveAndPush = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ runId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await requireWriter(context.userId);
    const { getDispatchSettings, pushRun, runExceptionBlock } = await import("@/lib/dispatch.server");
    const settings = await getDispatchSettings();
    const { data: run } = await db().from("dispatch_runs").select("route_id, route_code, run_date, status, lock_at").eq("id", data.runId).maybeSingle();
    if (!run) throw new Error("Dispatch run not found");
    const blocked = await runExceptionBlock(run);
    if (blocked) return { ok: false as const, error: blocked };
    if (!(settings.enabledRouteIds ?? []).includes(String(run.route_id))) {
      return { ok: false as const, error: "Route is in shadow mode — enable it in Dispatch settings before pushing" };
    }
    if (run.lock_at && Date.now() >= Date.parse(run.lock_at)) {
      return { ok: false as const, error: "Run is locked; Samsara is not modified after the lock time" };
    }
    const res = await pushRun(data.runId, context.userId);
    return res.ok ? { ok: true as const, action: res.action, reason: res.reason, samsaraRouteId: res.samsaraRouteId } : { ok: false as const, error: res.error };
  });

export const previewDelta = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ runId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await requireViewer(context.userId);
    const { previewRunDelta } = await import("@/lib/dispatch.server");
    return previewRunDelta(data.runId);
  });

export const cancelRun = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ runId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await requireWriter(context.userId);
    const { cancelDispatchRun } = await import("@/lib/dispatch.server");
    return cancelDispatchRun(data.runId);
  });

/* --------------------------------------------------------- address queue */

export const listAddressQueue = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireViewer(context.userId);

    const { data: pending } = await db()
      .from("samsara_address_map")
      .select("*")
      .eq("verified", false)
      .order("updated_at", { ascending: false })
      .limit(1000);

    const { fetchAllRows } = await import("./supabase-fetch-all");
    const { queueRowsFromBoard } = await import("./dispatch/address-queue");
    const allMaps = await fetchAllRows<{ p21_ship_to_id: string }>(
      () => db().from("samsara_address_map").select("p21_ship_to_id", { count: "exact" }),
      { label: "dispatch address queue known ship-tos" },
    );
    const known = new Set(allMaps.map((p) => String(p.p21_ship_to_id)));
    const { data: job } = await db()
      .from("p21_bridge_jobs")
      .select("id, result, completed_at, created_at")
      .eq("kind", "sql.select").eq("status", "done").eq("payload->>slug", "dispatch-board")
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    const boardRows = queueRowsFromBoard(job?.result?.rows ?? [], known)
      .sort((a, b) => b.ticket_count - a.ticket_count || String(a.customer_name ?? "").localeCompare(String(b.customer_name ?? "")));
    const boardShipToIds = new Set(boardRows.map((r) => r.p21_ship_to_id));

    // Holds from recent builds are the other half of the queue: a ship_to that
    // never got a map row at all still needs a human.
    const { data: holds } = await db()
      .from("dispatch_stops")
      .select("p21_ship_to_id, customer_name, customer_id, hold_reason, stop_notes, state, dispatch_run_id")
      .eq("hold", true)
      .order("created_at", { ascending: false })
      .limit(2000);

    const extra = new Map<string, any>();
    for (const h of holds ?? []) {
      const key = String(h.p21_ship_to_id ?? "");
      if (!key || known.has(key) || boardShipToIds.has(key) || extra.has(key)) continue;
      extra.set(key, {
        id: null,
        p21_ship_to_id: key,
        customer_id: h.customer_id,
        customer_name: h.customer_name,
        raw_addr1: null,
        raw_city: null,
        raw_state: h.state,
        raw_zip: null,
        verified: false,
        samsara_address_id: null,
        match_confidence: null,
        match_method: null,
        notes: h.stop_notes,
        hold_reason: h.hold_reason,
      });
    }

    return { rows: [...(pending ?? []), ...boardRows, ...extra.values()], boardPulledAt: job?.completed_at ?? null };
  });

export const listSamsaraAddresses = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireViewer(context.userId);
    try {
      const { fetchAddresses } = await import("@/lib/samsara/hos.server");
      const rows = await fetchAddresses();
      return { ok: true as const, addresses: rows.map((a) => ({ id: a.id, name: a.name, formattedAddress: a.formattedAddress })) };
    } catch (e: any) {
      return { ok: false as const, error: e?.message ?? String(e), addresses: [] };
    }
  });

/** Rank existing Samsara addresses against a queue row's raw P21 address. */
export const suggestAddressMatches = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) =>
    z
      .object({
        addr1: z.string().nullish(),
        addr2: z.string().nullish(),
        city: z.string().nullish(),
        state: z.string().nullish(),
        zip: z.string().nullish(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireViewer(context.userId);
    try {
      const { fetchAddresses } = await import("@/lib/samsara/hos.server");
      const addresses = await fetchAddresses();
      const candidates = addresses.map((a) => {
        const text = String(a.formattedAddress ?? "");
        const parts = text.split(",").map((p) => p.trim());
        return {
          samsaraAddressId: a.id,
          address: {
            addr1: parts[0] ?? text,
            city: parts[1] ?? null,
            state: (parts[2] ?? "").split(" ")[0] ?? null,
            zip: (parts[2] ?? "").split(" ")[1] ?? null,
          },
          name: a.name,
          formattedAddress: a.formattedAddress,
        };
      });
      const ranked = rankCandidates(
        { addr1: data.addr1 ?? null, addr2: data.addr2 ?? null, city: data.city ?? null, state: data.state ?? null, zip: data.zip ?? null },
        candidates as any,
      ).slice(0, 8);
      return {
        ok: true as const,
        candidates: ranked.map((c: any) => ({
          samsaraAddressId: c.samsaraAddressId,
          name: c.name,
          formattedAddress: c.formattedAddress,
          score: c.score,
          method: c.method,
        })),
      };
    } catch (e: any) {
      return { ok: false as const, error: e?.message ?? String(e), candidates: [] };
    }
  });

export const resolveAddress = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) =>
    z
      .object({
        action: z.enum(["confirm", "correct", "create"]),
        p21ShipToId: z.string().min(1),
        samsaraAddressId: z.string().nullish(),
        customerId: z.string().nullish(),
        customerName: z.string().nullish(),
        raw: z
          .object({
            addr1: z.string().nullish(),
            addr2: z.string().nullish(),
            city: z.string().nullish(),
            state: z.string().nullish(),
            zip: z.string().nullish(),
          })
          .optional(),
        latitude: z.number().nullish(),
        longitude: z.number().nullish(),
        radiusMeters: z.number().min(30).max(2000).optional(),
        notes: z.string().nullish(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireWriter(context.userId);

    let samsaraAddressId = data.samsaraAddressId ?? null;
    let method = data.action === "create" ? "created" : data.action === "correct" ? "manual" : "confirmed";

    if (data.action === "create") {
      const raw = data.raw ?? {};
      const formatted = [raw.addr1, raw.addr2, raw.city, [raw.state, raw.zip].filter(Boolean).join(" ")]
        .map((p) => String(p ?? "").trim())
        .filter(Boolean)
        .join(", ");
      if (!formatted) return { ok: false as const, error: "Address text is required to create a Samsara address" };
      const hasLatitude = typeof data.latitude === "number";
      const hasLongitude = typeof data.longitude === "number";
      if (hasLatitude !== hasLongitude) {
        return { ok: false as const, error: "Enter both latitude and longitude, or leave both blank" };
      }
      method = hasLatitude && hasLongitude ? "created" : "created_geocoded";
      try {
        const { createAddress } = await import("@/lib/samsara/routes.server");
        const rec = await createAddress({
          name: data.customerName || `P21 ${data.p21ShipToId}`,
          formattedAddress: formatted,
          ...(typeof data.latitude === "number" && typeof data.longitude === "number"
            ? { latitude: data.latitude, longitude: data.longitude } : {}),
          radiusMeters: data.radiusMeters ?? 150,
          externalIds: { p21ShipTo: String(data.p21ShipToId) },
        });
        samsaraAddressId = String(rec.id);
      } catch (e: any) {
        return { ok: false as const, error: `Samsara address create failed: ${e?.message ?? String(e)}` };
      }
    }

    if (!samsaraAddressId) return { ok: false as const, error: "A Samsara address is required" };

    const { error } = await db()
      .from("samsara_address_map")
      .upsert(
        {
          p21_ship_to_id: String(data.p21ShipToId),
          customer_id: data.customerId ?? null,
          customer_name: data.customerName ?? null,
          raw_addr1: data.raw?.addr1 ?? null,
          raw_addr2: data.raw?.addr2 ?? null,
          raw_city: data.raw?.city ?? null,
          raw_state: data.raw?.state ?? null,
          raw_zip: data.raw?.zip ?? null,
          samsara_address_id: samsaraAddressId,
          match_method: method,
          verified: true,
          verified_at: new Date().toISOString(),
          verified_by: context.userId,
          notes: data.notes ?? null,
        },
        { onConflict: "p21_ship_to_id" },
      );
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, samsaraAddressId };
  });

/* ------------------------------------------------------ sequence template */

export const listSequenceTemplate = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ routeId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await requireViewer(context.userId);
    const { data: rows } = await db()
      .from("route_stop_sequences")
      .select("*")
      .eq("route_id", data.routeId)
      .order("position", { ascending: true })
      .limit(2000);
    return { rows: rows ?? [] };
  });

const templateRowSchema = z.object({
  cityRaw: z.string().min(1),
  state: z.string().min(2).max(2),
  deliveryDowLabel: z.string().min(1),
  isPickup: z.boolean().optional(),
  notes: z.string().nullish(),
});

export const saveSequenceTemplate = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ routeId: z.string().uuid(), rows: z.array(templateRowSchema).max(500) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireWriter(context.userId);
    await db().from("route_stop_sequences").delete().eq("route_id", data.routeId);
    if (data.rows.length) {
      const { error } = await db()
        .from("route_stop_sequences")
        .insert(
          data.rows.map((r, i) => ({
            route_id: data.routeId,
            position: i + 1,
            city_norm: normalizeCity(r.cityRaw),
            state: normalizeState(r.state),
            delivery_dow_label: r.deliveryDowLabel,
            is_pickup: Boolean(r.isPickup),
            notes: r.notes ?? null,
          })),
        );
      if (error) return { ok: false as const, error: error.message };
    }
    return { ok: true as const, count: data.rows.length };
  });

/**
 * Preview (and optionally commit) a pasted template. Preview is the default:
 * nothing is written until `commit` is explicitly true, and bad lines are
 * returned so the operator sees exactly what was rejected.
 */
export const importSequencePaste = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ routeId: z.string().uuid(), text: z.string().max(200_000), commit: z.boolean().optional() }).parse(i))
  .handler(async ({ data, context }) => {
    await requireViewer(context.userId);
    const parsed = parseSequencePaste(data.text);
    if (!data.commit) return { ok: true as const, committed: false, ...parsed };
    await requireWriter(context.userId);
    if (parsed.errors.length) {
      return { ok: false as const, committed: false, ...parsed, error: `${parsed.errors.length} line(s) could not be parsed` };
    }
    await db().from("route_stop_sequences").delete().eq("route_id", data.routeId);
    if (parsed.rows.length) {
      const { error } = await db()
        .from("route_stop_sequences")
        .insert(
          parsed.rows.map((r) => ({
            route_id: data.routeId,
            position: r.position,
            city_norm: r.cityNorm,
            state: r.state,
            delivery_dow_label: r.deliveryDowLabel,
            is_pickup: r.isPickup,
          })),
        );
      if (error) return { ok: false as const, committed: false, ...parsed, error: error.message };
    }
    return { ok: true as const, committed: true, ...parsed };
  });

/* ------------------------------------------------------------- settings */

export const getDispatchSettingsFn = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireViewer(context.userId);
    const { getDispatchSettings } = await import("@/lib/dispatch.server");
    return getDispatchSettings();
  });

export const saveDispatchSettingsFn = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) =>
    z
      .object({
        enabledRouteIds: z.array(z.string().uuid()).optional(),
        autoPushRouteIds: z.array(z.string().uuid()).optional(),
        depotDepartLocal: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        stopIncrementMin: z.number().int().min(1).max(240).optional(),
        lockOffset: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        viewName: z.string().min(3).optional(),
        viewAvailable: z.boolean().optional(),
        buildDelayMin: z.number().int().min(0).max(240).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.userId);
    const { saveDispatchSettings } = await import("@/lib/dispatch.server");
    return saveDispatchSettings(data);
  });

/* -------------------------------------------------------- driver mapping */

export const listDriverMappings = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireViewer(context.userId);
    const { data: rows } = await db().from("dispatch_driver_map").select("*").limit(1000);
    let roster: Array<{ id: string; name: string }> = [];
    let rosterError: string | null = null;
    try {
      const { fetchDrivers } = await import("@/lib/samsara/hos.server");
      roster = (await fetchDrivers()).map((d) => ({ id: d.id, name: d.name }));
    } catch (e: any) {
      rosterError = e?.message ?? String(e);
    }
    return { rows: rows ?? [], roster, rosterError };
  });

export const saveDriverMapping = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) =>
    z
      .object({
        routeId: z.string().uuid(),
        samsaraDriverId: z.string().nullish(),
        driverNameRaw: z.string().nullish(),
        confirmed: z.boolean(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireWriter(context.userId);
    const { error } = await db()
      .from("dispatch_driver_map")
      .upsert(
        {
          route_id: data.routeId,
          samsara_driver_id: data.samsaraDriverId ?? null,
          driver_name_raw: data.driverNameRaw ?? null,
          // Unconfirmed mappings are deliberately inert: routes get created
          // unassigned rather than assigned to a guess.
          confirmed: Boolean(data.confirmed && data.samsaraDriverId),
        },
        { onConflict: "route_id" },
      );
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

/* ---------------------------------------------- P21 tickets board (2026-09) */

async function boardFromRows(rows: any[], jobId: string | null, pulledAt: string | null) {
  const { getDispatchDateBasis } = await import("@/lib/dispatch.server");
  const { buildDispatchBoard } = await import("@/lib/dispatch/board");
  const { localDateIn, addDaysISO } = await import("@/lib/truck-capacity/cutoffs");
  const today = localDateIn("America/Chicago", new Date());
  const [basis, { data: cutoffs }, { data: settings }, { data: demand }, { data: exc }] =
    await Promise.all([
      getDispatchDateBasis(),
      db()
        .from("route_cutoffs")
        .select("route_id, p21_code, cutoff_dow, cutoff_time, run_dows, active")
        .eq("active", true)
        .limit(2000),
      db().from("truck_capacity_settings").select("excluded_p21_codes").limit(1).maybeSingle(),
      db()
        .from("truck_capacity_p21_demand")
        .select(
          "route_id, ship_date, order_count, total_cube_ft, est_pallets, projected_capacity_frac, snapshot_at",
        )
        .gte("ship_date", today)
        .order("ship_date")
        .order("route_id")
        .order("snapshot_at", { ascending: false })
        .limit(5000),
      db()
        .from("dispatch_run_exceptions")
        .select("id, p21_code, run_date, kind, reason, note, created_by, created_at")
        .gte("run_date", addDaysISO(today, -60))
        .order("run_date")
        .order("p21_code")
        .limit(5000),
    ]);
  const ids = [...new Set((exc ?? []).map((e: any) => e.created_by).filter(Boolean))];
  const { data: profs } = ids.length ? await db().from("profiles").select("id, display_name, email").in("id", ids) : { data: [] };
  const nameOf = new Map((profs ?? []).map((p: any) => [p.id, p.display_name || p.email]));
  const exceptions = (exc ?? []).map((e: any) => ({ ...e, created_by_name: nameOf.get(e.created_by) ?? null }));
  const routeIds = [
    ...new Set(
      (demand ?? [])
        .map((d: { route_id?: string | null }) => d.route_id)
        .filter((id: unknown): id is string => typeof id === "string" && id.length > 0),
    ),
  ];
  const { data: caps, error: capErr } = routeIds.length
    ? await db()
        .from("truck_capacity_routes")
        .select("id, cube_full_truck_ft3, pallets_full_truck")
        .in("id", routeIds)
    : {
        data: [] as {
          id: string;
          cube_full_truck_ft3: number | null;
          pallets_full_truck: number | null;
        }[],
        error: null,
      };
  if (capErr) throw new Error(`Route pallet capacity unavailable: ${capErr.message}`);
  const { attachRouteCapacity } = await import("@/lib/truck-capacity/est-pallets");
  const board = buildDispatchBoard(
    rows,
    cutoffs ?? [],
    attachRouteCapacity(demand ?? [], caps ?? []),
    {
      basis,
      today,
      excludedCodes: (settings?.excluded_p21_codes ?? []) as string[],
      exceptions,
    },
  );
  return { ...board, jobId, pulledAt };
}

/** Latest board from the most recent dispatch-board bridge pull (no new job). */
export const getDispatchBoard = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireViewer(context.userId);
    const { data: job } = await db()
      .from("p21_bridge_jobs")
      .select("id, result, completed_at, created_at")
      .eq("kind", "sql.select").eq("status", "done").eq("payload->>slug", "dispatch-board")
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!job) return null;
    return boardFromRows(job.result?.rows ?? [], job.id, job.completed_at ?? job.created_at);
  });

/** Refresh: one sql.select bridge job against vw_route_dispatch, then rebuild. */
export const refreshDispatchBoard = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .handler(async ({ context }) => {
    await requireViewer(context.userId);
    const { getDispatchSettings, buildDispatchViewSql } = await import("@/lib/dispatch.server");
    const { runJob } = await import("@/lib/p21.server");
    const s = await getDispatchSettings();
    const sql = buildDispatchViewSql(s.viewName, null);
    const { jobId, result } = await runJob("sql.select", { sql, slug: "dispatch-board" }, 90000);
    return boardFromRows((result as any)?.rows ?? [], jobId as string, new Date().toISOString());
  });

export const saveDispatchDateBasis = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ basis: z.enum(["pick_ticket_print", "earliest_required", "requested", "promise"]) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.userId);
    const { data: row } = await db().from("truck_capacity_settings").select("id").limit(1).maybeSingle();
    if (!row) throw new Error("truck_capacity_settings row missing");
    const { error } = await db().from("truck_capacity_settings").update({ dispatch_date_basis: data.basis, updated_by: context.userId }).eq("id", row.id);
    if (error) throw new Error(error.message);
    return { basis: data.basis };
  });

/* ---------------------------------------------- Run exceptions (2026-09-29) */

export const saveRunException = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({
    p21Code: z.string().trim().min(1).max(20),
    runDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    kind: z.enum(["no_run", "reduced"]),
    reason: z.enum(["short_week", "driver_pto", "other"]),
    note: z.string().trim().max(500).nullable().optional(),
  }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.userId);
    const { error } = await db().from("dispatch_run_exceptions").upsert({
      p21_code: data.p21Code.toUpperCase(), run_date: data.runDate, kind: data.kind, reason: data.reason,
      note: data.note || null, created_by: context.userId,
    }, { onConflict: "p21_code,run_date" });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const deleteRunException = createServerFn({ method: "POST" })
  .middleware([denyLegacyBranchAccess])
  .inputValidator((i) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.userId);
    const { error } = await db().from("dispatch_run_exceptions").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
