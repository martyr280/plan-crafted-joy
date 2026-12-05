// Role access matrix: each role reaches only the routes, records and actions it is permitted.
// Runs the real gates (requireAnyRole, legacy branch gate, branch warehouse scope) against a
// mocked role table, and checks every service-role server function is wired to a role gate.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

let rolesByUser: Record<string, string[]> = {};
let lookupFails = false;
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: async (_c: string, uid: string) =>
          lookupFails
            ? { data: null, error: { message: "db down" } }
            : { data: (rolesByUser[uid] ?? []).map((role) => ({ role })), error: null },
      }),
    }),
  },
}));

const gate = await import("../role-gate.server");
const { checkLegacyAccessWith } = await import("../branch-guard");
const scope = await import("../warehouse-scope");

const ROLES = [
  "admin", "ops_orders", "ops_ar", "ops_logistics", "ops_reports",
  "sales_rep", "ops_logistics_admin", "sales_manager", "branch_manager",
] as const;
type Role = (typeof ROLES)[number];

// Expected access per gate, written out per role (not derived from the gate constants).
const EXPECT: Record<string, Role[]> = {
  "Inbound email / webhooks / email monitor": ["admin", "ops_orders", "ops_ar", "ops_logistics"],
  "Order line edits": ["admin", "ops_orders"],
  "Pricer reads": ["admin", "ops_orders", "ops_ar", "ops_logistics"],
  "Published price lists": ["admin", "ops_orders", "ops_ar", "sales_rep"],
  "Truck settings / workbook sync": ["admin", "ops_logistics_admin"],
  "RMA + Truck Capacity reads (any app role)": [
    "admin", "ops_orders", "ops_ar", "ops_logistics", "ops_reports",
    "sales_rep", "ops_logistics_admin", "sales_manager",
  ],
};
const SETS: Record<string, readonly string[] | undefined> = {
  "Inbound email / webhooks / email monitor": gate.INBOUND_READ_ROLES,
  "Order line edits": gate.ORDER_ROLES,
  "Pricer reads": gate.PRICE_READ_ROLES,
  "Published price lists": gate.PRICER_PUB_ROLES,
  "Truck settings / workbook sync": gate.LOGISTICS_ADMIN_ROLES,
  "RMA + Truck Capacity reads (any app role)": undefined,
};

beforeEach(() => {
  rolesByUser = Object.fromEntries(ROLES.map((r) => [`u_${r}`, [r]]));
  rolesByUser["u_none"] = [];
  rolesByUser["u_mixed"] = ["branch_manager", "admin"];
  lookupFails = false;
});

describe("server action gates: each role allowed only where permitted", () => {
  for (const [name, allowed] of Object.entries(EXPECT)) {
    for (const role of ROLES) {
      const ok = allowed.includes(role);
      it(`${name}: ${role} is ${ok ? "allowed" : "denied"}`, async () => {
        const p = gate.requireAnyRole(`u_${role}`, SETS[name]);
        if (ok) await expect(p).resolves.toBeUndefined();
        else await expect(p).rejects.toThrow(/do not have access/);
      });
    }
    it(`${name}: a signed-in user with no role is denied`, async () => {
      await expect(gate.requireAnyRole("u_none", SETS[name])).rejects.toThrow(/do not have access/);
    });
    it(`${name}: branch_manager mixed with admin is still denied`, async () => {
      await expect(gate.requireAnyRole("u_mixed", SETS[name])).rejects.toThrow(/do not have access/);
    });
  }
  it("fails closed when the role lookup errors", async () => {
    lookupFails = true;
    await expect(gate.requireAnyRole("u_admin")).rejects.toThrow(/Unable to verify/);
  });
  it("rejects a missing user id", async () => {
    await expect(gate.requireAnyRole("")).rejects.toThrow(/Authentication required/);
  });
});

describe("legacy server functions: only branch managers are turned away", () => {
  for (const role of ROLES) {
    it(`${role} ${role === "branch_manager" ? "denied" : "passes"} the branch gate`, async () => {
      const p = checkLegacyAccessWith(async () => [role], "u", async () => false);
      if (role === "branch_manager") await expect(p).rejects.toThrow(/warehouse-scoped/);
      else await expect(p).resolves.toBeUndefined();
    });
  }
  it("an invite-bound account with zero roles is denied", async () => {
    await expect(checkLegacyAccessWith(async () => [], "u", async () => true)).rejects.toThrow(/warehouse-scoped/);
  });
});

describe("branch manager records: one warehouse only", () => {
  const routes = [
    { id: "r1", code: "B1", hub: "Birmingham" },
    { id: "r2", code: "D1", hub: "Dallas" },
    { id: "r3", code: "O1", hub: "Ocala" },
  ];
  const s = scope.resolveBranchScope("bm", ["branch_manager"], [{ user_id: "bm", warehouse: "Dallas", active: true }]);
  it("sees only its own warehouse's routes", () => {
    expect(scope.scopedRoutes(s, routes).map((r) => r.id)).toEqual(["r2"]);
  });
  it("cannot open another warehouse's route", () => {
    expect(() => scope.assertRoute(s, routes, "r1")).toThrow();
  });
  it("other roles cannot take a branch scope", () => {
    for (const r of ROLES.filter((x) => x !== "branch_manager"))
      expect(() => scope.resolveBranchScope("u", [r], [{ user_id: "u", warehouse: "Dallas", active: true }])).toThrow();
  });
  it("needs exactly one active assignment", () => {
    expect(() => scope.resolveBranchScope("bm", ["branch_manager"], [])).toThrow();
    expect(() => scope.resolveBranchScope("bm", ["branch_manager"], [
      { user_id: "bm", warehouse: "Dallas", active: true },
      { user_id: "bm", warehouse: "Ocala", active: true },
    ])).toThrow();
  });
  it("branch pages are limited to Driver Time, Truck Capacity and Dispatch", () => {
    expect(scope.isBranchPath("/dispatch")).toBe(true);
    for (const p of ["/orders", "/pricer", "/spiff", "/settings", "/sales-reports", "/territory-map"])
      expect(scope.isBranchPath(p)).toBe(false);
  });
});

describe("wiring: every server function that uses full database access checks a role", () => {
  const dir = join(__dirname, "..");
  const GATES = /await (requireAnyRole|assertAdmin|requireAdmin|requireManager|requireViewer|requireWriter|requireDriverPay|requireRmaAdmin|requireLogisticsAdmin|requireOpsOrAdmin|hasAnyRoleSrv|resolveScope)\(/;
  // Reviewed exceptions: pre-login emails, and handlers that check roles through the caller's own client.
  const EXEMPT = new Set([
    "auth-emails.functions.ts:requestMagicLink",
    "auth-emails.functions.ts:requestPasswordReset",
    "p21.functions.ts:submitOrderToP21",
    "ask-nelson.functions.ts:askNelson",
    "truck-capacity-reps.functions.ts:getUnderfilledRoutes",
  ]);
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".functions.ts"))) {
    const parts = readFileSync(join(dir, f), "utf8").split(/export const (\w+) = createServerFn/);
    for (let i = 1; i < parts.length; i += 2) {
      const body = parts[i + 1]!;
      const handler = body.slice(body.indexOf(".handler("));
      if (!/supabaseAdmin|db\(\)/.test(handler) || EXEMPT.has(`${f}:${parts[i]}`)) continue;
      it(`${f}: ${parts[i]} checks a role`, () => expect(handler).toMatch(GATES));
    }
  }
  it("submitOrderToP21 limits submission to admin or orders staff", () => {
    const src = readFileSync(join(dir, "p21.functions.ts"), "utf8");
    expect(src).toMatch(/r\.role === "admin" \|\| r\.role === "ops_orders"/);
  });

  const expected: Record<string, string> = {
    "inbound-email:listInboundEmails": "INBOUND_READ_ROLES",
    "inbound-email:resolveOrderLineSku": "ORDER_ROLES",
    "inbound-email:reExtractOrderLineItems": "ORDER_ROLES",
    "webhook-debug:listWebhookDeliveries": "INBOUND_READ_ROLES",
    "email-monitor:getEmailMonitorStats": "INBOUND_READ_ROLES",
    "pricer:listSkuFamilies": "PRICE_READ_ROLES",
    "pricer:listPricerPublications": "PRICER_PUB_ROLES",
    "truck-capacity:getTruckSettings": "LOGISTICS_ADMIN_ROLES",
    "truck-capacity-sync:getWorkbookSyncStatus": "LOGISTICS_ADMIN_ROLES",
    "truck-capacity:getForecastBoard": "ANY",
    "truck-capacity:exportTruckWorkbook": "ANY",
    "truck-capacity:getForecastVsActual": "ANY",
    "truck-capacity:getTruckScoreboardV1": "ANY",
    "rma:getRmaAttribution": "ANY",
  };
  for (const [key, set] of Object.entries(expected)) {
    it(`${key} uses ${set}`, () => {
      const [file, fn] = key.split(":");
      const src = readFileSync(join(dir, `${file}.functions.ts`), "utf8");
      const body = src.split(`export const ${fn} = createServerFn`)[1]!.split("export const ")[0]!;
      const m = body.match(/requireAnyRole\(context\.userId(?:,\s*(\w+))?\)/);
      expect(m?.[1] ?? (m ? "ANY" : null)).toBe(set);
    });
  }
});

describe("sidebar: restricted pages are shown only to their roles", () => {
  const src = readFileSync(join(__dirname, "../../components/layout/AppSidebar.tsx"), "utf8");
  const rolesFor = (url: string) =>
    JSON.parse(src.match(new RegExp(`url: "${url}"[^}]*roles: (\\[[^\\]]*\\])`))![1]!) as string[];
  it("Order Mail: admin and orders staff", () => expect(rolesFor("/order-mail")).toEqual(["admin", "ops_orders"]));
  it("Dispatch: admin and logistics", () =>
    expect(rolesFor("/dispatch")).toEqual(["admin", "ops_logistics", "ops_logistics_admin"]));
  it("Territory Map: admin and sales manager", () =>
    expect(rolesFor("/territory-map")).toEqual(["admin", "sales_manager"]));
});
