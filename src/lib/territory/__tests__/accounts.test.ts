import { describe, expect, it } from "vitest";
import {
  aggregateAccounts,
  applyFilters,
  classify,
  indexPins,
  locateAccount,
  NOT_LOADED,
  NO_BG,
  NO_LOCATION,
  OUTSIDE,
  stateBoxes,
  totalsFor,
  type Pin,
  type SalesRow,
  type Territory,
} from "../accounts";

const row = (o: Partial<SalesRow>): SalesRow => ({
  cust_code: "1",
  customer_name: "Alpha Inc",
  rep_code: "R1",
  rep_name: "Rep One",
  bg: "N",
  city: "Houston",
  state: "TX",
  y2025: 100,
  y_current: 80,
  ann_current: 90,
  ...o,
});

describe("aggregateAccounts", () => {
  it("sums per cust_code, picks the top rep and keeps every rep code; coerces numeric strings", () => {
    const [a, ...rest] = aggregateAccounts([
      row({ rep_code: "R1", rep_name: "One", y2025: "100", y_current: "10", ann_current: "12" }),
      row({
        rep_code: "R2",
        rep_name: "Two",
        bg: "ISG",
        y2025: 500,
        y_current: 50,
        ann_current: 60,
      }),
    ]);
    expect(rest).toHaveLength(0);
    expect(a.y2025).toBe(600);
    expect(a.yCurrent).toBe(60);
    expect(a.annCurrent).toBe(72);
    expect(a.repCode).toBe("R2");
    expect(a.repCodes).toEqual(["R1", "R2"]);
    expect(a.bg).toBe("ISG");
  });
  it("maps N/blank buying group to NO_BG and keeps unknown codes raw", () => {
    const l = aggregateAccounts([
      row({ cust_code: "1", bg: "N" }),
      row({ cust_code: "2", bg: null }),
      row({ cust_code: "3", bg: "xyz" }),
    ]);
    expect(l.map((a) => a.bg)).toEqual([NO_BG, NO_BG, "XYZ"]);
  });
});

describe("classify", () => {
  it("covers every status", () => {
    expect(classify(100, 200)).toBe("up");
    expect(classify(200, 100)).toBe("down");
    expect(classify(100, 100)).toBe("flat");
    expect(classify(0, 50)).toBe("new");
    expect(classify(50, 0)).toBe("lost");
    expect(classify(0, 0)).toBe("none");
  });
  it("is inactive only when both values are exactly zero; negatives stay active", () => {
    expect(classify(-100, -50)).toBe("up");
    expect(classify(-50, -100)).toBe("down");
    expect(classify(-100, -100)).toBe("flat");
    expect(classify(-100, 0)).not.toBe("none");
    expect(classify(0, -25)).not.toBe("none");
    expect(classify(100, -25)).toBe("lost");
  });
});

const square = (a: number, b: number) => [
  [a, a],
  [b, a],
  [b, b],
  [a, b],
  [a, a],
];
const terr: Territory[] = [
  {
    id: "t1",
    name: "T1",
    rawName: "T1 raw",
    repLabel: "x",
    geometry: { type: "Polygon", coordinates: [square(-100, -90)] },
  },
];
const pin = (o: Partial<Pin>): Pin => ({
  name: "Alpha",
  folder: null,
  territoryRaw: null,
  sales2025: 0,
  sales2026: 0,
  lat: 0,
  lon: 0,
  ...o,
});

describe("locateAccount", () => {
  const [acct] = aggregateAccounts([row({})]);
  const centroids = {
    "TX|HOUSTON": [-95, 29.7] as [number, number],
    "TX|OTHER": [-99, 31] as [number, number],
    "OK|X": [-97, 35] as [number, number],
  };
  it("prefers the pin, then city centroid, then none", () => {
    const withPin = locateAccount(acct, {
      pinsByName: indexPins([pin({ lat: -95, lon: -95 })]),
      centroids,
      boxes: null,
      territories: terr,
    });
    expect(withPin.locationSource).toBe("pin");
    const city = locateAccount(acct, {
      pinsByName: new Map(),
      centroids,
      boxes: null,
      territories: terr,
    });
    expect(city.locationSource).toBe("city");
    expect([city.lon, city.lat]).toEqual([-95, 29.7]);
    const none = locateAccount(acct, {
      pinsByName: new Map(),
      centroids: {},
      boxes: null,
      territories: terr,
    });
    expect(none.locationSource).toBe("none");
    expect(none.territoryId).toBe(NO_LOCATION);
  });
  it("with several same-name pins and none in the state, falls back to the city center", () => {
    const boxes = stateBoxes(centroids);
    const pins = indexPins([pin({ lat: 40, lon: -75 }), pin({ lat: 41, lon: -76 })]);
    const r = locateAccount(acct, { pinsByName: pins, centroids, boxes, territories: null });
    expect(r.locationSource).toBe("city");
    expect([r.lon, r.lat]).toEqual([-95, 29.7]);
    const noCity = locateAccount(acct, {
      pinsByName: pins,
      centroids: {},
      boxes: null,
      territories: null,
    });
    expect(noCity.locationSource).toBe("none");
    // a lone pin is still used
    const one = locateAccount(acct, {
      pinsByName: indexPins([pin({ lat: 40, lon: -75 })]),
      centroids,
      boxes,
      territories: null,
    });
    expect(one.locationSource).toBe("pin");
  });
  it("picks the pin inside the account's state, never just the first", () => {
    const boxes = stateBoxes(centroids);
    const pins = indexPins([pin({ lat: 35, lon: -97 }), pin({ lat: 30, lon: -98 })]);
    expect(locateAccount(acct, { pinsByName: pins, centroids, boxes, territories: null }).lat).toBe(
      30,
    );
    const ok = aggregateAccounts([row({ state: "ZZ" })])[0];
    const r = locateAccount(ok, { pinsByName: pins, centroids, boxes, territories: null });
    expect(r.locationSource).toBe("none"); // no pin in ZZ, and no ZZ city centroid either
    expect(r.lat).toBeNull();
  });
  it("territory states: inside, outside, not loaded", () => {
    expect(
      locateAccount(acct, {
        pinsByName: indexPins([pin({ lat: -95, lon: -95 })]),
        centroids,
        boxes: null,
        territories: terr,
      }).territoryId,
    ).toBe("t1");
    expect(
      locateAccount(acct, { pinsByName: new Map(), centroids, boxes: null, territories: terr })
        .territoryId,
    ).toBe(OUTSIDE);
    expect(
      locateAccount(acct, { pinsByName: new Map(), centroids, boxes: null, territories: null })
        .territoryId,
    ).toBe(NOT_LOADED);
  });
});

describe("totals and filters", () => {
  const accts = aggregateAccounts([
    row({ cust_code: "1", y2025: 100, ann_current: 150, y_current: 50, rep_code: "A" }),
    row({ cust_code: "2", y2025: 200, ann_current: 100, y_current: 90, rep_code: "B", bg: "ISG" }),
    row({ cust_code: "3", y2025: 0, ann_current: 0, y_current: 0, rep_code: "A" }),
  ]).map((a) =>
    locateAccount(a, { pinsByName: new Map(), centroids: {}, boxes: null, territories: null }),
  );
  it("totals per basis", () => {
    const t = totalsFor(accts, "annualized");
    expect([t.up, t.down, t.prev, t.cur, t.change]).toEqual([1, 1, 300, 250, -50]);
    expect(t.pct).toBeCloseTo(-1 / 6);
    expect(totalsFor(accts, "ytd").cur).toBe(140);
    expect(totalsFor([], "ytd").pct).toBeNull();
  });
  it("hides no-sales accounts by default and filters by rep and buying group", () => {
    const f = { territories: [], reps: [], bgs: [], showInactive: false };
    expect(applyFilters(accts, f, "ytd")).toHaveLength(2);
    expect(applyFilters(accts, { ...f, showInactive: true }, "ytd")).toHaveLength(3);
    expect(applyFilters(accts, { ...f, reps: ["B"] }, "ytd")).toHaveLength(1);
    expect(applyFilters(accts, { ...f, bgs: ["ISG"] }, "ytd")[0].custCode).toBe("2");
  });
});

describe("negative sales", () => {
  it("keeps accounts with negative values in totals and the default filter", () => {
    const rows = aggregateAccounts([
      row({ cust_code: "N", y2025: -100, y_current: -50, ann_current: -60 }),
      row({ cust_code: "Z", y2025: 0, y_current: 0, ann_current: 0 }),
      row({ cust_code: "P", y2025: 200, y_current: 100, ann_current: 120 }),
    ]);
    const loc = rows.map((a) => ({
      ...a,
      lat: null,
      lon: null,
      locationSource: "none" as const,
      territoryId: NO_LOCATION,
    }));
    const f = applyFilters(
      loc,
      { territories: [], reps: [], bgs: [], showInactive: false },
      "annualized",
    );
    expect(f.map((a) => a.custCode).sort()).toEqual(["N", "P"]);
    const t = totalsFor(f, "annualized");
    expect([t.prev, t.cur, t.accounts]).toEqual([100, 60, 2]);
  });
});
