import { describe, expect, it } from "vitest";
import {
  aggregateAccounts,
  locateAccount,
  type Pin,
  type SalesRow,
  type Territory,
} from "../accounts";
import { overThreshold, reconcile, thresholdFor } from "../reconcile";

const row = (o: Partial<SalesRow>): SalesRow => ({
  cust_code: "1",
  customer_name: "Alpha Inc",
  rep_code: "R",
  rep_name: "R",
  bg: "N",
  city: null,
  state: null,
  y2025: 0,
  y_current: 0,
  ann_current: 0,
  ...o,
});
const pin = (o: Partial<Pin>): Pin => ({
  name: "Alpha",
  folder: "F1",
  territoryRaw: "F1",
  sales2025: 0,
  sales2026: 0,
  lat: 5,
  lon: 5,
  ...o,
});
const sq = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
  [0, 0],
];
const terr: Territory[] = [
  {
    id: "t1",
    name: "Terr One",
    rawName: "F1",
    repLabel: "",
    geometry: { type: "Polygon", coordinates: [sq] },
  },
];

describe("threshold", () => {
  it("uses max($5,000, 10% of the larger value)", () => {
    expect(thresholdFor(1000, 2000)).toBe(5000);
    expect(thresholdFor(100000, 80000)).toBe(10000);
    expect(overThreshold(100000, 90000)).toBe(false); // exactly 10%
    expect(overThreshold(100000, 89999)).toBe(true);
    expect(overThreshold(0, 5000)).toBe(false);
    expect(overThreshold(0, 5001)).toBe(true);
  });
});

describe("reconcile", () => {
  const located = aggregateAccounts([
    row({ cust_code: "1", customer_name: "Alpha Inc", y2025: 100000, y_current: 50000 }),
    row({ cust_code: "2", customer_name: "Beta & Co", y2025: 20000, y_current: 1000 }),
    row({ cust_code: "3", customer_name: "Gamma LLC", y2025: 7000, y_current: 7000 }), // not on map
    row({ cust_code: "4", customer_name: "Zero Inc", y2025: 0, y_current: 0 }), // no sales -> not counted
  ]).map((a) =>
    locateAccount(a, {
      pinsByName: new Map([
        ["ALPHA", [pin({})]],
        ["BETA AND", [pin({ name: "Beta and Co", lat: 50, lon: 50 })]],
      ]),
      centroids: null,
      boxes: null,
      territories: terr,
    }),
  );
  const pins = [
    pin({ name: "ALPHA", sales2025: 60000, sales2026: 30000, lat: 5, lon: 5 }),
    pin({ name: "Alpha Inc.", sales2025: 38000, sales2026: 21000, lat: 6, lon: 6 }), // ship-to: summed
    pin({
      name: "Beta and Co",
      sales2025: 20000,
      sales2026: 1000,
      lat: 50,
      lon: 50,
      territoryRaw: "elsewhere",
    }),
    pin({ name: "Nobody", sales2025: 1, sales2026: 1, territoryRaw: null }),
  ];
  const r = reconcile(located, pins, terr);

  it("matches by normalized name and sums ship-to pins", () => {
    expect(r.pinsTotal).toBe(4);
    expect(r.matchedPins).toBe(3);
    expect(r.matchRate).toBeCloseTo(0.75);
    expect(r.unmatchedPins.map((p) => p.name)).toEqual(["Nobody"]);
    const alpha = r.rows.find((x) => x.key === "ALPHA")!;
    expect([alpha.pinCount, alpha.ref2025, alpha.ref2026]).toEqual([2, 98000, 51000]);
    expect([alpha.diff2025, alpha.diff2026]).toEqual([-2000, 1000]);
    expect(alpha.over).toBe(false);
  });
  it("counts Nelson accounts with sales that are not on the map", () => {
    expect(r.nelsonNotOnMap.map((a) => a.custCode)).toEqual(["3"]);
  });
  it("flags accounts over threshold", () => {
    const g = reconcile(
      located,
      [pin({ name: "Alpha", sales2025: 50000, sales2026: 50000 })],
      terr,
    );
    expect(g.overRows.map((x) => x.key)).toEqual(["ALPHA"]);
  });
  it("territory totals: reference by folder, Nelson by polygon", () => {
    const t1 = r.territories.find((t) => t.id === "t1")!;
    expect(t1.label).toBe("Terr One");
    expect([t1.refAccounts, t1.ref2025]).toEqual([2, 98000]);
    expect([t1.nelsonAccounts, t1.nelson2025, t1.nelsonYtd]).toEqual([1, 100000, 50000]);
    expect(r.territories.some((t) => t.label === "Outside territories")).toBe(true);
    expect(r.territories.some((t) => t.label === "Pins in no matching folder")).toBe(true);
  });
  it("handles empty input", () => {
    const e = reconcile([], [], null);
    expect(e.matchRate).toBeNull();
    expect(e.territories).toEqual([]);
  });
});

describe("unavailable pin values and negative sales", () => {
  const acc = aggregateAccounts([
    row({ cust_code: "1", customer_name: "Alpha Inc", y2025: 1000, y_current: 1000 }),
    row({ cust_code: "2", customer_name: "Neg Co", y2025: -500, y_current: -100 }),
  ]).map((a) =>
    locateAccount(a, { pinsByName: new Map(), centroids: null, boxes: null, territories: terr }),
  );
  it("keeps NULL pin sales null and excludes them from flags and totals", () => {
    const r = reconcile(
      acc,
      [
        pin({ name: "Alpha", sales2025: null, sales2026: 900000 }),
        pin({ name: "Other", sales2025: 10, sales2026: 10 }),
      ],
      terr,
    );
    const row1 = r.rows.find((x) => x.key === "ALPHA")!;
    expect([row1.ref2025, row1.diff2025, row1.incomplete, row1.over]).toEqual([
      null,
      null,
      true,
      false,
    ]);
    expect(r.excludedPins).toBe(1);
    const t1 = r.territories.find((t) => t.id === "t1")!;
    expect([t1.refAccounts, t1.refExcluded, t1.ref2025, t1.ref2026]).toEqual([1, 1, 10, 10]);
  });
  it("counts accounts with negative sales as having sales", () => {
    const r = reconcile(acc, [], terr);
    expect(r.nelsonNotOnMap.map((a) => a.custCode).sort()).toEqual(["1", "2"]);
    expect(r.territories.reduce((n, t) => n + t.nelsonAccounts, 0)).toBe(2);
  });
});
