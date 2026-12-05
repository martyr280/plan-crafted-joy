import { beforeEach, describe, expect, it, vi } from "vitest";

const st = vi.hoisted(() => ({
  rows: [] as Array<Record<string, any>>,
  updates: [] as Array<{ id: string; item_short: string }>,
  failIds: new Set<string>(),
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => {
      const q: any = {
        select: () => q,
        order: () => q,
        range: async (f: number, t: number) => ({ data: st.rows.slice(f, t + 1), error: null, count: st.rows.length }),
        update: (patch: { item_short: string }) => ({
          eq: async (_c: string, id: string) => {
            if (st.failIds.has(id)) return { error: { message: "boom" } };
            st.updates.push({ id, item_short: patch.item_short });
            return { error: null };
          },
        }),
      };
      return q;
    },
  },
}));

import { computeFamilyLabels, recomputeFamilies, type FamilyRow } from "../pricer.server";

const row = (id: string, item: string, list: number, extra: Partial<FamilyRow> = {}): FamilyRow => ({
  id, item, mfg: "M", category: "C", list_price: list, price_l1: list, price_l2: list, price_l3: list, price_l4: list, price_l5: list, ...extra,
});

beforeEach(() => { st.rows = []; st.updates = []; st.failIds = new Set(); vi.spyOn(console, "warn").mockImplementation(() => {}); });

describe("computeFamilyLabels", () => {
  it("(a) WSXN0410WHTSIL and WSXN0080CGYSIL with identical prices are NOT grouped", () => {
    const m = computeFamilyLabels([row("1", "WSXN0410WHTSIL", 10), row("2", "WSXN0080CGYSIL", 10)]);
    expect(m.get("1")).toBe("WSXN0410WHTSIL");
    expect(m.get("2")).toBe("WSXN0080CGYSIL");
  });

  it("(b) PL102APN + PL102CGY with identical prices share 'PL102'", () => {
    const m = computeFamilyLabels([row("1", "PL102APN", 5), row("2", "PL102CGY", 5)]);
    expect(m.get("1")).toBe("PL102");
    expect(m.get("2")).toBe("PL102");
  });

  it("(c) colliding prefix 'ABCD1' from two price groups -> both fall back; no label spans >1 tuple", () => {
    const rows = [row("1", "ABCD1X", 1), row("2", "ABCD1Y", 1), row("3", "ABCD1Z", 2), row("4", "ABCD1W", 2)];
    const m = computeFamilyLabels(rows);
    for (const r of rows) expect(m.get(r.id)).toBe(r.item);
    const tuples = new Map<string, Set<number>>();
    for (const r of rows) {
      const l = m.get(r.id)!;
      tuples.set(l, (tuples.get(l) ?? new Set()).add(r.list_price!));
    }
    expect([...tuples.values()].filter((s) => s.size > 1)).toHaveLength(0);
  });

  it("(c2) a singleton whose own item equals another group's prefix forces that group back", () => {
    const m = computeFamilyLabels([row("1", "PL102APN", 5), row("2", "PL102CGY", 5), row("3", "PL102", 9)]);
    expect([m.get("1"), m.get("2"), m.get("3")]).toEqual(["PL102APN", "PL102CGY", "PL102"]);
  });

  it("(d) prefix shorter than 4 or under 60% of the shortest item -> own items", () => {
    const short = computeFamilyLabels([row("1", "ABC1", 3), row("2", "ABC2", 3)]);
    expect([short.get("1"), short.get("2")]).toEqual(["ABC1", "ABC2"]);
    const thin = computeFamilyLabels([row("3", "ABCDE12345X", 4), row("4", "ABCDE99999Y", 4)]);
    expect([thin.get("3"), thin.get("4")]).toEqual(["ABCDE12345X", "ABCDE99999Y"]);
  });
});

describe("computeFamilyLabels fold (NB-6)", () => {
  const labels = (rows: FamilyRow[]) => rows.map((r) => computeFamilyLabels(rows).get(r.id));

  it("same-price models+finishes whose group prefix fails fold into one family per model stem", () => {
    // Group prefix 'WSXN0' is under 60% of the shortest item, so level 0 fails.
    const rows = [row("1", "WSXN0384MWN", 10), row("2", "WSXN0384ESP", 10), row("3", "WSXN0410MWN", 10), row("4", "WSXN0410ESP", 10)];
    expect(labels(rows)).toEqual(["WSXN0384", "WSXN0384", "WSXN0410", "WSXN0410"]);
  });

  it("adjacent models whose group prefix passes keep the level-0 label (unchanged)", () => {
    const rows = [row("1", "WSXN0384MWN", 10), row("2", "WSXN0384ESP", 10), row("3", "WSXN0385MWN", 10), row("4", "WSXN0385ESP", 10)];
    expect(labels(rows)).toEqual(["WSXN038", "WSXN038", "WSXN038", "WSXN038"]);
  });

  it("same stem in two different price tuples is NOT folded (no mixed label)", () => {
    const rows = [row("1", "WSXN0384MWN", 10), row("2", "WSXN0384ESP", 11)];
    expect(labels(rows)).toEqual(["WSXN0384MWN", "WSXN0384ESP"]);
    // Also when each tuple has its own stem cluster: both clusters fall back.
    const both = [row("1", "WSXN0384MWN", 10), row("2", "WSXN0384ESP", 10), row("3", "WSXN0384CGY", 11), row("4", "WSXN0384WHT", 11)];
    expect(labels(both)).toEqual(both.map((r) => r.item));
  });

  it("a stem needs a trailing digit and >= 4 chars", () => {
    expect(labels([row("1", "JAXHINGES", 7), row("2", "JAXBRACKET", 7)])).toEqual(["JAXHINGES", "JAXBRACKET"]);
    // Stem 'AB1' is only 3 chars; 'ZZZZ9Q' keeps the group prefix from passing.
    const shortStem = [row("3", "AB1X", 8), row("4", "AB1Y", 8), row("5", "ZZZZ9Q", 8)];
    expect(labels(shortStem)).toEqual(["AB1X", "AB1Y", "ZZZZ9Q"]);
  });

  it("a level-0 collision demotes to stem clusters, not straight to own items", () => {
    // Group price 1 shares 'ABCD1' at level 0, which is the own item of a price-2 SKU.
    const rows = [row("1", "ABCD10X", 1), row("2", "ABCD10Y", 1), row("3", "ABCD11X", 1), row("4", "ABCD11Y", 1), row("5", "ABCD1", 2)];
    expect(labels(rows)).toEqual(["ABCD10", "ABCD10", "ABCD11", "ABCD11", "ABCD1"]);
    // Without the colliding SKU the group-level label still wins (level 0 unchanged).
    expect(labels(rows.slice(0, 4))).toEqual(["ABCD1", "ABCD1", "ABCD1", "ABCD1"]);
  });

  it("only the colliding stem cluster falls back; its siblings stay folded", () => {
    const rows = [row("1", "WSXN0384MWN", 10), row("2", "WSXN0384ESP", 10), row("3", "WSXN0410MWN", 10), row("4", "WSXN0410ESP", 10), row("5", "WSXN0384", 12)];
    expect(labels(rows)).toEqual(["WSXN0384MWN", "WSXN0384ESP", "WSXN0410", "WSXN0410", "WSXN0384"]);
  });

  it("a cluster of 1 inside a folded group keeps its own item", () => {
    const rows = [row("1", "WSXN0384MWN", 10), row("2", "WSXN0384ESP", 10), row("3", "WSXN0390MWN", 10), row("4", "JAXHINGES", 10)];
    expect(labels(rows)).toEqual(["WSXN0384", "WSXN0384", "WSXN0390MWN", "JAXHINGES"]);
  });

  const seededRows = (): FamilyRow[] => {
    let seed = 1205;
    const next = (n: number) => { seed = (seed * 1664525 + 1013904223) >>> 0; return Math.floor((seed / 2 ** 32) * n); };
    const prefixes = ["WSXN", "PL", "JAX", "ABCD", "Q"];
    const finishes = ["MWN", "ESP", "CGY", "WHTSIL", "APN", "", "X"];
    const seen = new Set<string>();
    const out: FamilyRow[] = [];
    while (out.length < 300) {
      const model = next(40);
      const bare = next(12) === 0;
      const item = bare ? `JAXPART${"ABCDEFGH"[next(8)]}${"ABCDEFGH"[next(8)]}` : `${prefixes[next(prefixes.length)]}${String(model).padStart(next(2) ? 4 : 2, "0")}${finishes[next(finishes.length)]}`;
      if (seen.has(item)) continue;
      seen.add(item);
      // Mostly priced by model, sometimes not, so stems land in one or several tuples.
      const price = next(4) === 0 ? next(5) : model % 5;
      out.push(row(`id-${out.length}`, item, price, { category: next(10) === 0 ? "D" : "C" }));
    }
    return out;
  };
  const tupleOf = (r: FamilyRow) => `${r.category}|${r.list_price}`;

  it("invariants on ~300 seeded rows: no mixed label, label is own item or a shared prefix, order-independent", () => {
    const rows = seededRows();
    const m = computeFamilyLabels(rows);
    expect(m.size).toBe(rows.length);
    const byLabel = new Map<string, FamilyRow[]>();
    for (const r of rows) byLabel.set(m.get(r.id)!, [...(byLabel.get(m.get(r.id)!) ?? []), r]);
    for (const [label, members] of byLabel) {
      expect(new Set(members.map(tupleOf)).size).toBe(1);
      if (members.length === 1 && members[0].item === label) continue;
      expect(members.length).toBeGreaterThanOrEqual(2);
      for (const r of members) expect(r.item.startsWith(label)).toBe(true);
    }
    // The fixture really exercises folding and fallbacks.
    expect([...byLabel.values()].filter((ms) => ms.length >= 2).length).toBeGreaterThan(10);
    expect(rows.filter((r) => m.get(r.id) === r.item).length).toBeGreaterThan(10);

    let seed = 77;
    const shuffled = [...rows];
    for (let i = shuffled.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const m2 = computeFamilyLabels(shuffled);
    expect(Object.fromEntries([...m2].sort())).toEqual(Object.fromEntries([...m].sort()));
  });

  it("is stable when run twice on the same rows", () => {
    const rows = seededRows();
    const snapshot = JSON.stringify(rows);
    const first = computeFamilyLabels(rows);
    const second = computeFamilyLabels(rows);
    expect([...second]).toEqual([...first]);
    expect(JSON.stringify(rows)).toBe(snapshot);
  });
});

describe("recomputeFamilies writes", () => {
  const thousandWith600Changes = () =>
    Array.from({ length: 1000 }, (_, i) => ({ ...row(`id-${i}`, `SKU${i}`, i), item_short: i < 600 ? null : `SKU${i}` }));

  it("(e) 600 changes of 1,000 rows -> nothing written, skipped set, updated 0", async () => {
    st.rows = thousandWith600Changes();
    const res = await recomputeFamilies();
    expect(st.updates).toHaveLength(0);
    expect(res.updated).toBe(0);
    expect(res.changed).toBe(600);
    expect(res.skipped).toMatch(/600 of 1000/);
  });

  it("(e) same with force:true -> written", async () => {
    st.rows = thousandWith600Changes();
    const res = await recomputeFamilies({ force: true });
    expect(res.skipped).toBeUndefined();
    expect(res.updated).toBe(600);
    expect(st.updates).toHaveLength(600);
  });

  it("(f) 3 of 10 updates error -> 7 counted, 3 failed, throws after the loop", async () => {
    st.rows = Array.from({ length: 10 }, (_, i) => ({ ...row(`id-${i}`, `SKU${i}`, i), item_short: null }));
    st.failIds = new Set(["id-1", "id-4", "id-8"]);
    await expect(recomputeFamilies()).rejects.toThrow("3 of 10 updates failed (7 succeeded)");
    expect(st.updates).toHaveLength(7);
  });
});
