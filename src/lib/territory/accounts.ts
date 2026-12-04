// Pure account model for the Territory Map. Nelson's sales_report_rows are the source of truth;
// reference pins only supply coordinates (fallback) and the reconciliation comparison.
import { findTerritory, type TerritoryGeometry } from "./geometry";
import { normalizeAccountName, placeKey } from "./names";

export type SalesRow = {
  cust_code: string;
  customer_name: string | null;
  rep_code: string;
  rep_name: string | null;
  bg: string | null;
  city: string | null;
  state: string | null;
  y2025: number | string | null;
  y_current: number | string | null;
  ann_current: number | string | null;
};

export type Territory = {
  id: string;
  name: string;
  rawName: string;
  repLabel: string;
  geometry: TerritoryGeometry;
};
export type Pin = {
  name: string;
  folder: string | null;
  territoryRaw: string | null;
  sales2025: number | null; // null = unavailable in the reference data
  sales2026: number | null;
  lat: number;
  lon: number;
};

export type Basis = "annualized" | "ytd";
export type Status = "up" | "down" | "flat" | "new" | "lost" | "none";
export type LocationSource = "pin" | "city" | "none";

export const OUTSIDE = "__outside";
export const NO_LOCATION = "__no_location";
export const NOT_LOADED = "__not_loaded";
export const NO_BG = "__no_bg";

export type Account = {
  custCode: string;
  name: string;
  nameKey: string;
  city: string | null;
  state: string | null;
  repCode: string;
  repName: string;
  repCodes: string[];
  bg: string; // raw code, or NO_BG
  y2025: number;
  yCurrent: number;
  annCurrent: number;
};

export type LocatedAccount = Account & {
  lat: number | null;
  lon: number | null;
  locationSource: LocationSource;
  territoryId: string; // territory id | OUTSIDE | NO_LOCATION | NOT_LOADED
};

const num = (v: number | string | null | undefined): number => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : 0;
};

export function normalizeBg(bg: string | null | undefined): string {
  const t = (bg ?? "").trim().toUpperCase();
  return t === "" || t === "N" ? NO_BG : t;
}

/** One account per cust_code: sums dollars; rep = row with the largest y2025+y_current. */
export function aggregateAccounts(rows: SalesRow[]): Account[] {
  const by = new Map<string, { acc: Account; top: number }>();
  for (const r of rows) {
    const weight = num(r.y2025) + num(r.y_current);
    const cur = by.get(r.cust_code);
    if (!cur) {
      by.set(r.cust_code, {
        top: weight,
        acc: {
          custCode: r.cust_code,
          name: r.customer_name ?? r.cust_code,
          nameKey: normalizeAccountName(r.customer_name),
          city: r.city,
          state: r.state,
          repCode: r.rep_code,
          repName: r.rep_name ?? r.rep_code,
          repCodes: [r.rep_code],
          bg: normalizeBg(r.bg),
          y2025: num(r.y2025),
          yCurrent: num(r.y_current),
          annCurrent: num(r.ann_current),
        },
      });
      continue;
    }
    const a = cur.acc;
    a.y2025 += num(r.y2025);
    a.yCurrent += num(r.y_current);
    a.annCurrent += num(r.ann_current);
    if (!a.repCodes.includes(r.rep_code)) a.repCodes.push(r.rep_code);
    if (weight > cur.top) {
      cur.top = weight;
      a.repCode = r.rep_code;
      a.repName = r.rep_name ?? r.rep_code;
      a.bg = normalizeBg(r.bg);
      a.city = r.city ?? a.city;
      a.state = r.state ?? a.state;
      a.name = r.customer_name ?? a.name;
      a.nameKey = normalizeAccountName(a.name);
    }
  }
  return [...by.values()].map((v) => v.acc);
}

export const currentValue = (a: Account, basis: Basis) =>
  basis === "annualized" ? a.annCurrent : a.yCurrent;

/** No sales in either period means exactly zero in both; negatives (credits) are real activity. */
export const isInactive = (prev: number, cur: number) => prev === 0 && cur === 0;

export function classify(prev: number, cur: number): Status {
  if (isInactive(prev, cur)) return "none";
  const p = Math.round(prev);
  const c = Math.round(cur);
  if (p <= 0 && c > 0) return "new";
  if (p > 0 && c <= 0) return "lost";
  if (c > p) return "up";
  if (c < p) return "down";
  return "flat";
}

export const accountStatus = (a: Account, basis: Basis): Status =>
  classify(a.y2025, currentValue(a, basis));

// ---- locations ----

export type Centroids = Record<string, [number, number]>; // key -> [lon, lat]
type Box = { minLat: number; maxLat: number; minLon: number; maxLon: number };

export function stateBoxes(c: Centroids): Map<string, Box> {
  const m = new Map<string, Box>();
  for (const [k, [lon, lat]] of Object.entries(c)) {
    const st = k.slice(0, 2);
    const b = m.get(st);
    if (!b) m.set(st, { minLat: lat, maxLat: lat, minLon: lon, maxLon: lon });
    else {
      b.minLat = Math.min(b.minLat, lat);
      b.maxLat = Math.max(b.maxLat, lat);
      b.minLon = Math.min(b.minLon, lon);
      b.maxLon = Math.max(b.maxLon, lon);
    }
  }
  return m;
}

export function indexPins(pins: Pin[]): Map<string, Pin[]> {
  const m = new Map<string, Pin[]>();
  for (const p of pins) {
    const k = normalizeAccountName(p.name);
    if (!k) continue;
    const l = m.get(k);
    if (l) l.push(p);
    else m.set(k, [p]);
  }
  return m;
}

/**
 * Pin sharing the name: the first one inside the account's state box. A single pin is used as is; when
 * several share the name and none is in the state (or the state is unknown), no pin is taken and the
 * caller falls back to the city center.
 */
export function pickPin(
  list: Pin[] | undefined,
  state: string | null,
  boxes: Map<string, Box> | null,
): Pin | null {
  if (!list?.length) return null;
  const box = boxes?.get((state ?? "").toUpperCase());
  if (box) {
    const hit = list.find(
      (p) =>
        p.lat >= box.minLat && p.lat <= box.maxLat && p.lon >= box.minLon && p.lon <= box.maxLon,
    );
    if (hit) return hit;
  }
  return list.length === 1 ? list[0] : null;
}

export type LocateInput = {
  pinsByName: Map<string, Pin[]>;
  centroids: Centroids | null;
  boxes: Map<string, Box> | null;
  territories: Territory[] | null; // null = not loaded
};

export function locateAccount(a: Account, inp: LocateInput): LocatedAccount {
  let lat: number | null = null;
  let lon: number | null = null;
  let src: LocationSource = "none";
  const pin = pickPin(inp.pinsByName.get(a.nameKey), a.state, inp.boxes);
  if (pin) {
    lat = pin.lat;
    lon = pin.lon;
    src = "pin";
  } else {
    const k = placeKey(a.city, a.state);
    const c = k && inp.centroids ? inp.centroids[k] : undefined;
    if (c) {
      lon = c[0];
      lat = c[1];
      src = "city";
    }
  }
  let territoryId: string;
  if (lat === null || lon === null) territoryId = NO_LOCATION;
  else if (!inp.territories) territoryId = NOT_LOADED;
  else territoryId = findTerritory(lon, lat, inp.territories)?.id ?? OUTSIDE;
  return { ...a, lat, lon, locationSource: src, territoryId };
}

export const locateAll = (accounts: Account[], inp: LocateInput) =>
  accounts.map((a) => locateAccount(a, inp));

// ---- summaries ----

export type Totals = {
  accounts: number;
  up: number;
  down: number;
  prev: number;
  cur: number;
  change: number;
  pct: number | null;
};

export function totalsFor(list: LocatedAccount[], basis: Basis): Totals {
  let up = 0,
    down = 0,
    prev = 0,
    cur = 0;
  for (const a of list) {
    const c = currentValue(a, basis);
    prev += a.y2025;
    cur += c;
    const s = classify(a.y2025, c);
    if (s === "up") up++;
    else if (s === "down") down++;
  }
  return {
    accounts: list.length,
    up,
    down,
    prev,
    cur,
    change: cur - prev,
    pct: prev > 0 ? (cur - prev) / prev : null,
  };
}

export function totalsByTerritory(list: LocatedAccount[], basis: Basis): Map<string, Totals> {
  const g = new Map<string, LocatedAccount[]>();
  for (const a of list) {
    const l = g.get(a.territoryId);
    if (l) l.push(a);
    else g.set(a.territoryId, [a]);
  }
  return new Map([...g].map(([k, v]) => [k, totalsFor(v, basis)]));
}

export type Filters = {
  territories: string[];
  reps: string[];
  bgs: string[];
  showInactive: boolean;
};

export function applyFilters(list: LocatedAccount[], f: Filters, basis: Basis): LocatedAccount[] {
  return list.filter((a) => {
    if (!f.showInactive && isInactive(a.y2025, currentValue(a, basis))) return false;
    if (f.territories.length && !f.territories.includes(a.territoryId)) return false;
    if (f.reps.length && !a.repCodes.some((r) => f.reps.includes(r))) return false;
    if (f.bgs.length && !f.bgs.includes(a.bg)) return false;
    return true;
  });
}
