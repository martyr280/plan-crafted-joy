// NB-7: P21 order creation is not connected. Approving must never claim an order, write a
// status / P21 id, or enqueue a bridge job; the bridge handler must never return an order id.
import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const mem = vi.hoisted(() => ({
  roles: [] as string[],
  adminCalls: [] as Array<{ table: string; op: string }>,
  runJob: null as unknown as ReturnType<typeof import("vitest").vi.fn>,
}));

vi.mock("@tanstack/react-start", async () => ({
  createServerFn: (await import("../driver-time/__tests__/fixtures/weekly-db")).serverFnChain,
  createServerOnlyFn: (fn: unknown) => fn,
}));
vi.mock("@/lib/branch-guard", () => ({ denyLegacyBranchAccess: {} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("../p21.server", () => {
  mem.runJob = vi.fn(async () => ({ result: { p21_order_id: "P21-123456" } }));
  return {
    assertAdmin: vi.fn(async () => {}),
    runJob: mem.runJob,
    bucketFor: vi.fn(),
    applyE2GSnapshot: vi.fn(),
    applyPricerSync: vi.fn(),
    isTransientBackendError: vi.fn(),
    sanitizeBridgeSql: vi.fn(),
  };
});
vi.mock("@/integrations/supabase/client.server", () => {
  // Records every service-role call. A pending order is there to be claimed, so the
  // old code path would succeed end to end if the guard were missing.
  const ORDER = { id: "11111111-1111-4111-8111-111111111111", status: "pending_review", customer_id: "C1", customer_name: "Synthetic Co", po_number: "PO-1", line_items: [{ sku: "A", qty: 1, unit_price: 2 }], p21_order_id: null };
  const from = (table: string) => {
    const result = { data: [ORDER], error: null };
    const q: any = new Proxy(() => {}, {
      get: (_t, p: string) => {
        if (p === "then") return (res: any, rej: any) => Promise.resolve(result).then(res, rej);
        if (p === "single" || p === "maybeSingle") return async () => ({ data: ORDER, error: null });
        return (..._a: unknown[]) => {
          if (["select", "update", "insert", "upsert", "delete"].includes(p)) mem.adminCalls.push({ table, op: p });
          return q;
        };
      },
    });
    return q;
  };
  return { supabaseAdmin: { from, rpc: (name: string) => { mem.adminCalls.push({ table: name, op: "rpc" }); return Promise.resolve({ data: null, error: null }); } } };
});

import { submitOrderToP21, enqueueP21Job } from "../p21.functions";
import { P21_ORDER_SUBMIT_ENABLED, P21_SUBMIT_NOT_CONNECTED_MESSAGE, assertP21OrderSubmitEnabled } from "../p21-order-submit";

const ORDER_ID = "11111111-1111-4111-8111-111111111111";
const userClient = () => ({
  from: () => ({ select: () => ({ eq: async () => ({ data: mem.roles.map((role) => ({ role })), error: null }) }) }),
});
const call = (fn: unknown, data: unknown) =>
  (fn as (i: unknown) => Promise<unknown>)({ data, context: { userId: "synthetic-user", supabase: userClient() } });

afterEach(() => { mem.adminCalls.length = 0; mem.roles = []; mem.runJob.mockClear(); });

describe("P21 order submit is switched off", () => {
  it("flag is off and the message is plain", () => {
    expect(P21_ORDER_SUBMIT_ENABLED).toBe(false);
    expect(P21_SUBMIT_NOT_CONNECTED_MESSAGE).toBe("P21 submission isn't connected yet. This order stays pending; nothing was sent to P21.");
    expect(() => assertP21OrderSubmitEnabled()).toThrow(P21_SUBMIT_NOT_CONNECTED_MESSAGE);
  });

  for (const role of ["admin", "ops_orders"]) {
    it(`submitOrderToP21 (${role}) refuses before any claim, write or bridge job`, async () => {
      mem.roles = [role];
      await expect(call(submitOrderToP21, { orderId: ORDER_ID, idempotencyKey: ORDER_ID })).rejects.toThrow(P21_SUBMIT_NOT_CONNECTED_MESSAGE);
      expect(mem.adminCalls).toEqual([]);
      expect(mem.runJob).not.toHaveBeenCalled();
    });
  }

  it("submitOrderToP21 still checks the role first", async () => {
    mem.roles = ["sales_rep"];
    await expect(call(submitOrderToP21, { orderId: ORDER_ID, idempotencyKey: ORDER_ID })).rejects.toThrow("Not authorized to submit orders");
    expect(mem.adminCalls).toEqual([]);
    expect(mem.runJob).not.toHaveBeenCalled();
  });

  it("enqueueP21Job refuses order.submit but still runs other kinds", async () => {
    for (const kind of ["order.submit", " Order.Submit "]) {
      await expect(call(enqueueP21Job, { kind, payload: { idempotencyKey: ORDER_ID } })).rejects.toThrow(P21_SUBMIT_NOT_CONNECTED_MESSAGE);
    }
    expect(mem.runJob).not.toHaveBeenCalled();
    await call(enqueueP21Job, { kind: "ping" });
    expect(mem.runJob).toHaveBeenCalledTimes(1);
    expect(mem.runJob.mock.calls[0][0]).toBe("ping");
  });
});

describe("bridge order.submit handler", () => {
  it("rejects as not implemented, returns no P21 id and writes no idempotency store", async () => {
    const dir = mkdtempSync(join(tmpdir(), "agentdata-"));
    const prev = process.env.AGENT_DATA_DIR;
    process.env.AGENT_DATA_DIR = dir;
    try {
      // @ts-expect-error plain JS bridge module, no type declarations
      const { submitOrder } = await import("../../../agent/handlers/submit-order.js");
      const payload = { customerId: "C1", poNumber: "PO-1", lines: [{ sku: "A", qty: 1, unitPrice: 2 }], idempotencyKey: ORDER_ID };
      let result: unknown;
      let message = "";
      try { result = await submitOrder(payload); } catch (e) { message = (e as Error).message; }
      expect(result).toBeUndefined();
      expect(message).toBe("order.submit is not implemented: P21 order creation is not connected yet (no order was created)");
      expect(message).not.toMatch(/P21-\d/);
      await expect(submitOrder(payload)).rejects.toThrow(/not implemented/);
      expect(existsSync(join(dir, "order-submit-idempotency.json"))).toBe(false);
      expect(readdirSync(dir)).toEqual([]);
    } finally {
      if (prev === undefined) delete process.env.AGENT_DATA_DIR; else process.env.AGENT_DATA_DIR = prev;
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
