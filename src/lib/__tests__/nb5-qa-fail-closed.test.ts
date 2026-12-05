// NB-5 QA: failed reads must surface as errors, and parse-po partial results must not overwrite orders.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (...p: string[]) => readFileSync(join(__dirname, "..", ...p), "utf8");

describe("hasAnyRoleSrv fails closed with an error", () => {
  for (const f of ["truck-capacity.functions.ts", "capacity-alerts.functions.ts"]) {
    it(f, () => {
      const src = read(f);
      const body = src.slice(src.indexOf("async function hasAnyRoleSrv"));
      const fn = body.slice(0, body.indexOf("\n}\n"));
      expect(fn).toContain('rpc("has_role"');
      expect(fn).toMatch(/if \(error\) throw new Error\("Unable to verify access"\)/);
    });
  }
});

describe("rep-scope reads check errors", () => {
  it("scopedRouteCodesFor throws on profile / route_salespeople errors", () => {
    const src = read("truck-capacity.functions.ts");
    const fn = src.slice(src.indexOf("async function scopedRouteCodesFor"));
    const head = fn.slice(0, fn.indexOf("return { scoped: true, repCode, codes }") > 0 ? fn.indexOf("return { scoped: true, repCode, codes }") : 2500);
    expect(head).toContain("profileErr");
    expect(head).toContain("mapsErr");
  });
  it("listCapacityAlerts checks prefs and profile errors", () => {
    const src = read("capacity-alerts.functions.ts");
    expect(src).toContain("pErr");
    expect(src).toMatch(/profiles"\)\.select\("sales_rep_code"\)[^\n]*\n\s*if \(error\) throw/);
  });
});

describe("parse-po callers", () => {
  it("unwrap { parsed } and refuse partial results", () => {
    const fns = read("inbound-email.functions.ts");
    const routing = read("inbound-routing.server.ts");
    expect(fns).toContain("body?.parsed ?? body");
    expect(fns).toMatch(/if \(po\.partial\)\s*{\s*throw/);
    expect(routing).toContain("body?.parsed ?? body");
    expect(routing).toContain("!po.partial && Array.isArray(po.line_items)");
  });
});
