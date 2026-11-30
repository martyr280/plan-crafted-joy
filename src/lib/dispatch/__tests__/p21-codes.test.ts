import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { p21CodesOf, cutoffsForCode } from "../p21-codes";
import type { RunException } from "../run-exceptions";

const ports = vi.hoisted(() => ({ from: vi.fn(), runJob: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: ports.from } }));
vi.mock("../../p21.server", () => ({ runJob: ports.runJob }));
vi.mock("../../samsara/routes.server", () => ({
  createRoute: vi.fn(), deleteRoute: vi.fn(), externalIdPath: vi.fn(),
  getRouteByExternalId: vi.fn(), patchRoute: vi.fn(),
}));
import { buildDispatchViewSql, DISPATCH_VIEW_COLUMNS, buildDispatchPlanForRun, runExceptionBlock } from "../../dispatch.server";

describe("P21 route codes", () => {
  it("splits, normalizes and excludes codes case-insensitively", () => {
    expect(p21CodesOf({ p21_route_code: "MSL01, ltl01" }, ["LTL01"])).toEqual(["MSL01"]);
  });
  it("falls back to the Nelson code when the P21 list is empty", () => {
    expect(p21CodesOf({ p21_route_code: null, code: "DAL-LOCAL" })).toEqual(["DAL-LOCAL"]);
    expect(p21CodesOf({ p21_route_code: " , ", code: " dal-local " })).toEqual(["DAL-LOCAL"]);
  });
  it("removes duplicates and empties while preserving order", () => {
    expect(p21CodesOf({ p21_route_code: " hou01, HOU02,,HOU01,hou03 " })).toEqual(["HOU01", "HOU02", "HOU03"]);
    expect(p21CodesOf({})).toEqual([]);
    expect(p21CodesOf({ code: "DAL-LOCAL" }, ["dal-local"])).toEqual([]);
  });
  it("keeps null and empty-code cutoffs and matching codes only", () => {
    const cutoffs = [{ p21_code: null }, { p21_code: "" }, { p21_code: "  " }, { p21_code: " msl01 " }, { p21_code: "LTL01" }];
    expect(cutoffsForCode(cutoffs, "MSL01")).toEqual(cutoffs.slice(0, 4));
  });
});

describe("dispatch view SQL", () => {
  const view = "p21_analytics_play.dbo.vw_route_dispatch";
  const oldBase = `SELECT ${DISPATCH_VIEW_COLUMNS.join(", ")} FROM ${view}`;
  it("one code is byte-identical to the old output for string and array", () => {
    expect(buildDispatchViewSql(view, "X")).toBe(`${oldBase} WHERE route_code = 'X'`);
    expect(buildDispatchViewSql(view, ["X"])).toBe(`${oldBase} WHERE route_code = 'X'`);
  });
  it("two codes use IN in one comment-free, semicolon-free SELECT", () => {
    const sql = buildDispatchViewSql(view, ["A", "B"]);
    expect(sql).toBe(`${oldBase} WHERE route_code IN ('A', 'B')`);
    expect(sql).not.toMatch(/;|--|\/\*/);
  });
  it("escapes quotes in single and multiple codes", () => {
    expect(buildDispatchViewSql(view, "A'B")).toBe(`${oldBase} WHERE route_code = 'A''B'`);
    expect(buildDispatchViewSql(view, ["A'B", "C"])).toBe(`${oldBase} WHERE route_code IN ('A''B', 'C')`);
  });
  it("null keeps no WHERE and an empty array throws", () => {
    expect(buildDispatchViewSql(view, null)).toBe(oldBase);
    expect(() => buildDispatchViewSql(view, [])).toThrow("No P21 route codes");
  });
});

describe("multi-code dispatch orchestration (mocked I/O only)", () => {
  let excluded: string[];
  let exceptions: RunException[];
  let rows: Record<string, unknown>[];
  const calls: Array<{ table: string; method: string; args: unknown[] }> = [];
  const cutoffs = ["MSL01", "LTL01"].map((p21_code) => ({
    p21_code, route_id: "route-1", cutoff_dow: 2, cutoff_time: "13:00:00",
    run_dows: [3, 4], tz: "America/Chicago", active: true,
  }));
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-28T15:00:00Z"));
    excluded = []; exceptions = []; rows = []; calls.length = 0;
    ports.runJob.mockReset();
    ports.runJob.mockImplementation(async () => ({ jobId: "mock-job", result: { rows } }));
    ports.from.mockImplementation((table: string) => {
      let single = false;
      const data = () => {
        switch (table) {
          case "app_settings": return { value: { viewAvailable: true } };
          case "truck_capacity_settings": return { excluded_p21_codes: excluded, dispatch_date_basis: "pick_ticket_print" };
          case "truck_capacity_routes": return { id: "route-1", code: "NELSON", p21_route_code: "MSL01,LTL01", cube_full_truck_ft3: 4000, pallets_full_truck: 20 };
          case "route_cutoffs": return cutoffs;
          case "dispatch_run_exceptions": return exceptions;
          // A null mocked persistence result stops before any stop mutations.
          case "dispatch_runs": return null;
          default: return single ? null : [];
        }
      };
      const query: Record<string, unknown> = {};
      for (const method of ["select", "eq", "gte", "limit", "in", "upsert", "maybeSingle", "single"]) {
        query[method] = (...args: unknown[]) => {
          calls.push({ table, method, args });
          if (method === "maybeSingle" || method === "single") single = true;
          return query;
        };
      }
      query["then"] = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: data(), error: null }).then(resolve);
      return query;
    });
  });
  afterEach(() => vi.useRealTimers());
  const ticket = (route_code: string, pick_ticket_no: string) => ({ route_code, pick_ticket_no, pick_ticket_print_date: "2026-09-29T16:45:00", fulfillment_status: "FULL", line_count: 1 });

  it("queries all codes once and concatenates each code's assigned tickets", async () => {
    rows = [ticket(" msl01 ", "1"), ticket("ltl01", "2"), ticket("OTHER", "3")];
    const result = await buildDispatchPlanForRun("route-1", "2026-09-30");
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(result.plan.runs.flatMap((r) => [...r.stops, ...r.holds]).map((s) => s.pickTicketNo).sort()).toEqual(["1", "2"]);
    expect(result.plan.runs.every((r) => r.routeCode === "NELSON")).toBe(true);
    expect(ports.runJob).toHaveBeenCalledTimes(1);
    expect(ports.runJob.mock.calls[0]?.[1]?.sql).toContain("IN ('MSL01', 'LTL01')");
    expect(calls.find((c) => c.table === "dispatch_run_exceptions" && c.method === "in")?.args).toEqual(["p21_code", ["MSL01", "LTL01"]]);
  });
  it("excludes configured codes and returns early when none remain", async () => {
    excluded = ["LTL01"];
    rows = [ticket("MSL01", "1"), ticket("LTL01", "2")];
    const result = await buildDispatchPlanForRun("route-1", "2026-09-30");
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(result.plan.runs.flatMap((r) => [...r.stops, ...r.holds])).toHaveLength(1);
    expect(ports.runJob.mock.calls[0]?.[1]?.sql).toContain("WHERE route_code = 'MSL01'");
    excluded = ["MSL01", "LTL01"];
    ports.runJob.mockClear();
    expect(await buildDispatchPlanForRun("route-1")).toEqual({ ok: false, error: "Route has no dispatchable P21 codes" });
    expect(ports.runJob).not.toHaveBeenCalled();
  });
  it("a no_run on either code blocks the truck before the bridge pull", async () => {
    exceptions = [{ p21_code: "LTL01", run_date: "2026-09-30", kind: "no_run", reason: "driver_pto" }];
    const result = await buildDispatchPlanForRun("route-1", "2026-09-30");
    expect(result.ok).toBe(false);
    expect(ports.runJob).not.toHaveBeenCalled();
    expect(await runExceptionBlock({ route_id: "route-1", run_date: "2026-09-30" })).toContain("Driver PTO");
  });
  it("a no_run on one code rolls tickets of both codes onto the next open date", async () => {
    exceptions = [{ p21_code: "LTL01", run_date: "2026-09-30", kind: "no_run", reason: "short_week" }];
    rows = [ticket("MSL01", "1"), ticket("LTL01", "2")];
    const result = await buildDispatchPlanForRun("route-1", "2026-10-01");
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(result.plan.runs.flatMap((r) => [...r.stops, ...r.holds]).map((s) => s.pickTicketNo).sort()).toEqual(["1", "2"]);
  });
});