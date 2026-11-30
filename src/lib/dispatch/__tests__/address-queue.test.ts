import { beforeEach, describe, expect, it, vi } from "vitest";
import { queueRowsFromBoard, type AddressQueueBoardRow } from "../address-queue";

const ports = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), runJob: vi.fn(), samsaraApi: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: ports.from, rpc: ports.rpc } }));
vi.mock("../../p21.server", () => ({ runJob: ports.runJob }));
vi.mock("../../samsara/hos.server", () => ({ samsaraApi: ports.samsaraApi }));
vi.mock("@/lib/branch-guard", () => ({ denyLegacyBranchAccess: {} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain = {
      middleware: () => chain,
      inputValidator: () => chain,
      handler: (fn: (input: { context: { userId: string } }) => unknown) =>
        async () => fn({ context: { userId: "mock-viewer" } }),
    };
    return chain;
  },
}));
import { listAddressQueue } from "../../dispatch.functions";

const ticket: AddressQueueBoardRow = {
  ship_to_id: "ship-1", customer_id: "customer-1", customer_name: "Test Customer", ship2_name: "Test Ship-to",
  ship2_addr1: "123 Test St", ship2_addr2: "Suite 2", ship2_city: "Test City", ship2_state: "AL", ship2_zip: "35000", route_code: "MSL01",
};

describe("queueRowsFromBoard", () => {
  it("deduplicates ship-tos, counts all their tickets, and preserves first-seen order", () => {
    const rows = queueRowsFromBoard([ticket, { ...ticket, ship_to_id: 22 }, ticket], new Set());
    expect(rows.map((r) => r.p21_ship_to_id)).toEqual(["ship-1", "22"]);
    expect(rows.map((r) => r.ticket_count)).toEqual([2, 1]);
  });
  it("skips known and empty ship-to ids", () => {
    expect(queueRowsFromBoard([ticket, { ship_to_id: "" }, { ship_to_id: null }, {}, { ship_to_id: "  " }], new Set(["ship-1"]))).toEqual([]);
  });
  it("carries every raw address field in the existing extra-row shape with board additions", () => {
    expect(queueRowsFromBoard([ticket], new Set())).toEqual([{
      id: null, p21_ship_to_id: "ship-1", customer_id: "customer-1", customer_name: "Test Customer",
      raw_addr1: "123 Test St", raw_addr2: "Suite 2", raw_city: "Test City", raw_state: "AL", raw_zip: "35000",
      verified: false, samsara_address_id: null, match_confidence: null, match_method: null,
      notes: "Open tickets: 1 on MSL01", hold_reason: "unmapped_address", ticket_count: 1, source: "board",
    }]);
  });
  it("falls back to ship2_name when customer_name is empty", () => {
    expect(queueRowsFromBoard([{ ...ticket, customer_name: "" }], new Set())[0]?.customer_name).toBe("Test Ship-to");
  });
  it("notes contain distinct sorted routes and the ticket count", () => {
    const rows = queueRowsFromBoard([ticket, { ...ticket, route_code: "LTL01" }, ticket], new Set());
    expect(rows[0]?.notes).toBe("Open tickets: 3 on LTL01, MSL01");
  });
});

describe("listAddressQueue saved-board enrichment (mocked reads only)", () => {
  let board: AddressQueueBoardRow[];
  let job: { result: { rows: AddressQueueBoardRow[] }; completed_at: string | null } | null;
  const calls: Array<{ table: string; method: string; args: unknown[] }> = [];
  const pending = { p21_ship_to_id: "pending-1", verified: false, raw_addr1: "Existing pending address" };
  const maps = Array.from({ length: 1001 }, (_, i) => ({ p21_ship_to_id: i === 1000 ? "verified-1" : `known-${i}` }));
  beforeEach(() => {
    calls.length = 0;
    ports.runJob.mockReset(); ports.samsaraApi.mockReset();
    ports.rpc.mockReset().mockResolvedValue({ data: true });
    board = [ticket, ticket, { ...ticket, ship_to_id: "verified-1" }, { ...ticket, ship_to_id: "pending-1" },
      { ...ticket, ship_to_id: "sort-z", customer_name: "Zed" }, { ...ticket, ship_to_id: "sort-a", customer_name: "Alpha" }];
    job = { result: { rows: board }, completed_at: "2026-11-30T18:00:00Z" };
    ports.from.mockImplementation((table: string) => {
      let unverified = false;
      let from = 0; let to = 999;
      const query: Record<string, unknown> = {};
      for (const method of ["select", "eq", "order", "limit", "maybeSingle", "range"]) {
        query[method] = (...args: unknown[]) => {
          calls.push({ table, method, args });
          if (method === "eq" && args[0] === "verified") unverified = true;
          if (method === "range") { from = Number(args[0]); to = Number(args[1]); }
          return query;
        };
      }
      query["then"] = (resolve: (value: unknown) => unknown) => {
        const allMaps = [...maps, { p21_ship_to_id: "pending-1" }];
        const data = table === "samsara_address_map" ? unverified ? [pending] : allMaps.slice(from, to + 1)
          : table === "p21_bridge_jobs" ? job
          : [{ p21_ship_to_id: "ship-1", customer_name: "Held duplicate" },
            { p21_ship_to_id: "hold-only", customer_name: "Hold only", state: "TX", stop_notes: "Existing note", hold_reason: "unmapped_address" }];
        return Promise.resolve({ data, error: null, count: allMaps.length }).then(resolve);
      };
      return query;
    });
  });

  it("adds raw board addresses, excludes verified mappings across all pages, retains remaining holds, and starts no job", async () => {
    const result = await listAddressQueue();
    expect(result.rows.map((r: { p21_ship_to_id: string }) => r.p21_ship_to_id)).toEqual(["pending-1", "ship-1", "sort-a", "sort-z", "hold-only"]);
    expect(result.rows[1]).toMatchObject({ raw_addr1: "123 Test St", raw_addr2: "Suite 2", raw_city: "Test City", raw_state: "AL", raw_zip: "35000", ticket_count: 2, source: "board" });
    expect(result.rows[4]).toMatchObject({ raw_addr1: null, raw_state: "TX", notes: "Existing note" });
    expect(result.boardPulledAt).toBe("2026-11-30T18:00:00Z");
    expect(calls.filter((c) => c.table === "samsara_address_map" && c.method === "range").map((c) => c.args)).toEqual([[0, 999], [1000, 1999]]);
    expect(calls.filter((c) => c.table === "p21_bridge_jobs" && c.method === "eq").map((c) => c.args)).toEqual([["kind", "sql.select"], ["status", "done"], ["payload->>slug", "dispatch-board"]]);
    expect(ports.runJob).not.toHaveBeenCalled();
    expect(ports.samsaraApi).not.toHaveBeenCalled();
    expect(calls.every((c) => ["select", "eq", "order", "limit", "maybeSingle", "range"].includes(c.method))).toBe(true);
  });
  it("keeps pending and hold-derived rows when there is no saved board", async () => {
    job = null;
    const result = await listAddressQueue();
    expect(result.rows.map((r: { p21_ship_to_id: string }) => r.p21_ship_to_id)).toEqual(["pending-1", "ship-1", "hold-only"]);
    expect(result.boardPulledAt).toBeNull();
    expect(ports.runJob).not.toHaveBeenCalled();
  });
});