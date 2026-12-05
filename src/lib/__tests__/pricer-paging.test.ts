import { describe, expect, it } from "vitest";
import {
  PRICER_PAGE_SIZE, pageCount, clampPage, pageSlice, pageRange, filterBySearch,
} from "@/lib/pricer-paging";

const make = (n: number) => Array.from({ length: n }, (_, i) => i);

describe("pricer paging helpers", () => {
  it("page size is 100", () => {
    expect(PRICER_PAGE_SIZE).toBe(100);
  });

  it("pageCount: min 1, rounds up", () => {
    expect(pageCount(0)).toBe(1);
    expect(pageCount(1)).toBe(1);
    expect(pageCount(100)).toBe(1);
    expect(pageCount(101)).toBe(2);
    expect(pageCount(10263)).toBe(103);
    expect(pageCount(25, 10)).toBe(3);
  });

  it("clampPage: page 0 and page 999 clamp into range", () => {
    expect(clampPage(0, 10263)).toBe(1);
    expect(clampPage(-5, 10263)).toBe(1);
    expect(clampPage(999, 10263)).toBe(103);
    expect(clampPage(50, 10263)).toBe(50);
    expect(clampPage(999, 0)).toBe(1);
    expect(clampPage(2, 100)).toBe(1);
    expect(clampPage(2, 101)).toBe(2);
    expect(clampPage(Number.NaN, 500)).toBe(1);
    expect(clampPage(3, 25, 10)).toBe(3);
  });

  it("pageSlice: 0 rows, 1 row, exactly 100, 101", () => {
    expect(pageSlice([], 1)).toEqual([]);
    expect(pageSlice([], 999)).toEqual([]);
    expect(pageSlice(make(1), 1)).toEqual([0]);
    expect(pageSlice(make(100), 1)).toHaveLength(100);
    expect(pageSlice(make(100), 2)).toHaveLength(100); // clamped to page 1
    expect(pageSlice(make(101), 1)).toHaveLength(100);
    expect(pageSlice(make(101), 2)).toEqual([100]);
  });

  it("pageSlice: 10,263 rows -> 103 pages, last page has 63 rows, out-of-range pages clamp", () => {
    const rows = make(10263);
    expect(pageSlice(rows, 1)[0]).toBe(0);
    expect(pageSlice(rows, 2)[0]).toBe(100);
    expect(pageSlice(rows, 2)).toHaveLength(100);
    const last = pageSlice(rows, 103);
    expect(last).toHaveLength(63);
    expect(last[0]).toBe(10200);
    expect(last[62]).toBe(10262);
    expect(pageSlice(rows, 0)).toEqual(pageSlice(rows, 1));
    expect(pageSlice(rows, 999)).toEqual(last);
  });

  it("pageRange: 1-based display numbers, 0/0 when empty", () => {
    expect(pageRange(1, 0)).toEqual({ from: 0, to: 0 });
    expect(pageRange(1, 1)).toEqual({ from: 1, to: 1 });
    expect(pageRange(1, 100)).toEqual({ from: 1, to: 100 });
    expect(pageRange(2, 101)).toEqual({ from: 101, to: 101 });
    expect(pageRange(2, 10263)).toEqual({ from: 101, to: 200 });
    expect(pageRange(103, 10263)).toEqual({ from: 10201, to: 10263 });
    expect(pageRange(0, 10263)).toEqual({ from: 1, to: 100 });
    expect(pageRange(999, 10263)).toEqual({ from: 10201, to: 10263 });
  });
});

describe("filterBySearch", () => {
  type Fam = { item_short: string; description: string };
  const rows: Fam[] = [
    { item_short: "PL102", description: "Lateral File" },
    { item_short: "PL155", description: "Bow Front Desk" },
    { item_short: "MNT30", description: "Mirella table, pl base" },
  ];
  const pick = (r: Fam) => [r.item_short, r.description];

  it("is case-insensitive", () => {
    expect(filterBySearch(rows, "pl1", pick).map((r) => r.item_short)).toEqual(["PL102", "PL155"]);
    expect(filterBySearch(rows, "DESK", pick).map((r) => r.item_short)).toEqual(["PL155"]);
  });

  it("trims the query", () => {
    expect(filterBySearch(rows, "  mnt30  ", pick).map((r) => r.item_short)).toEqual(["MNT30"]);
  });

  it("matches on any picked field", () => {
    expect(filterBySearch(rows, "pl", pick)).toHaveLength(3); // third row only via description
    expect(filterBySearch(rows, "pl", (r) => [r.item_short])).toHaveLength(2);
  });

  it("empty / whitespace query returns all rows", () => {
    expect(filterBySearch(rows, "", pick)).toBe(rows);
    expect(filterBySearch(rows, "   ", pick)).toBe(rows);
  });

  it("no match returns empty", () => {
    expect(filterBySearch(rows, "zzz", pick)).toEqual([]);
  });
});

describe("search across pages", () => {
  type Fam = { item_short: string };
  const families: Fam[] = Array.from({ length: 1000 }, (_, i) => ({ item_short: `FAM${String(i).padStart(4, "0")}` }));
  families[850] = { item_short: "UNIQUE-XYZ" };
  const pick = (r: Fam) => [r.item_short];

  it("a match on page 9 is found and shown on page 1 of the filtered list", () => {
    // Unfiltered, the match sits on page 9 and not on page 1.
    expect(pageSlice(families, 9).some((f) => f.item_short === "UNIQUE-XYZ")).toBe(true);
    expect(pageSlice(families, 1).some((f) => f.item_short === "UNIQUE-XYZ")).toBe(false);

    const filtered = filterBySearch(families, "unique-xyz", pick);
    expect(filtered).toEqual([{ item_short: "UNIQUE-XYZ" }]);
    expect(pageSlice(filtered, 1)).toEqual([{ item_short: "UNIQUE-XYZ" }]);
    expect(pageCount(filtered.length)).toBe(1);
  });

  it("filter then page returns every match exactly once across ceil(N/100) pages", () => {
    // "FAM0" matches FAM0000..FAM0999 minus the replaced index 850 = 999 rows.
    const filtered = filterBySearch(families, "fam0", pick);
    const n = filtered.length;
    expect(n).toBe(999);
    const pages = pageCount(n);
    expect(pages).toBe(Math.ceil(n / PRICER_PAGE_SIZE));

    const seen: string[] = [];
    for (let p = 1; p <= pages; p++) seen.push(...pageSlice(filtered, p).map((f) => f.item_short));
    expect(seen).toHaveLength(n);
    expect(new Set(seen).size).toBe(n);
    expect(seen).toEqual(filtered.map((f) => f.item_short));
  });

  it("a narrower multi-page match set is also complete", () => {
    // FAM01xx, FAM02xx -> via "fam01" = 100 rows; "fam0" covered above; use 3-page set.
    const filtered = filterBySearch(families, "5", pick); // any family number containing a 5
    const n = filtered.length;
    expect(n).toBeGreaterThan(200);
    const seen = new Set<string>();
    let total = 0;
    for (let p = 1; p <= pageCount(n); p++) {
      for (const f of pageSlice(filtered, p)) { seen.add(f.item_short); total++; }
    }
    expect(total).toBe(n);
    expect(seen.size).toBe(n);
  });
});
