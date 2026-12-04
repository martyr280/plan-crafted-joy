// INTERNAL reconciliation: Nelson's sales report (source of truth) vs the reference map's pin values.
import {
  currentValue,
  NOT_LOADED,
  NO_LOCATION,
  OUTSIDE,
  type Account,
  type LocatedAccount,
  type Pin,
  type Territory,
} from "./accounts";
import { normalizeAccountName } from "./names";

export const THRESHOLD_MIN = 5000;
export const THRESHOLD_PCT = 0.1;
export const THRESHOLD_RULE =
  "Over threshold when |difference| is more than the larger of $5,000 or 10% of the larger of the two values, in either year.";

export const thresholdFor = (a: number, b: number) =>
  Math.max(THRESHOLD_MIN, THRESHOLD_PCT * Math.max(Math.abs(a), Math.abs(b)));
export const overThreshold = (ref: number, nelson: number) =>
  Math.abs(ref - nelson) > thresholdFor(ref, nelson);

export type MatchRow = {
  key: string;
  pinName: string;
  nelsonName: string;
  pinCount: number;
  ref2025: number;
  ref2026: number;
  nelson2025: number;
  nelsonYtd: number;
  diff2025: number;
  diff2026: number;
  over: boolean;
};

export type TerritoryRecon = {
  id: string;
  label: string;
  refAccounts: number;
  ref2025: number;
  ref2026: number;
  nelsonAccounts: number;
  nelson2025: number;
  nelsonYtd: number;
  over: boolean;
};

export type Reconciliation = {
  pinsTotal: number;
  matchedPins: number;
  matchRate: number | null;
  unmatchedPins: Pin[];
  nelsonNotOnMap: Account[];
  rows: MatchRow[];
  overRows: MatchRow[];
  territories: TerritoryRecon[];
};

export function reconcile(
  accounts: LocatedAccount[],
  pins: Pin[],
  territories: Territory[] | null,
): Reconciliation {
  const nelsonByKey = new Map<string, LocatedAccount[]>();
  for (const a of accounts) {
    if (!a.nameKey) continue;
    const l = nelsonByKey.get(a.nameKey);
    if (l) l.push(a);
    else nelsonByKey.set(a.nameKey, [a]);
  }
  const pinsByKey = new Map<string, Pin[]>();
  const unmatchedPins: Pin[] = [];
  let matchedPins = 0;
  for (const p of pins) {
    const k = normalizeAccountName(p.name);
    if (k && nelsonByKey.has(k)) {
      matchedPins++;
      const l = pinsByKey.get(k);
      if (l) l.push(p);
      else pinsByKey.set(k, [p]);
    } else unmatchedPins.push(p);
  }

  const rows: MatchRow[] = [];
  for (const [k, ps] of pinsByKey) {
    const ns = nelsonByKey.get(k)!;
    const ref2025 = ps.reduce((s, p) => s + p.sales2025, 0);
    const ref2026 = ps.reduce((s, p) => s + p.sales2026, 0);
    const nelson2025 = ns.reduce((s, a) => s + a.y2025, 0);
    const nelsonYtd = ns.reduce((s, a) => s + a.yCurrent, 0);
    rows.push({
      key: k,
      pinName: ps[0].name,
      nelsonName: ns[0].name,
      pinCount: ps.length,
      ref2025,
      ref2026,
      nelson2025,
      nelsonYtd,
      diff2025: ref2025 - nelson2025,
      diff2026: ref2026 - nelsonYtd,
      over: overThreshold(ref2025, nelson2025) || overThreshold(ref2026, nelsonYtd),
    });
  }
  rows.sort(
    (a, b) =>
      Math.max(Math.abs(b.diff2025), Math.abs(b.diff2026)) -
      Math.max(Math.abs(a.diff2025), Math.abs(a.diff2026)),
  );

  const pinKeys = new Set(pins.map((p) => normalizeAccountName(p.name)));
  const nelsonNotOnMap = accounts.filter(
    (a) => (a.y2025 > 0 || a.yCurrent > 0) && !pinKeys.has(a.nameKey),
  );

  // Territory totals: reference by the pin's folder vs Nelson by point-in-polygon.
  const terr: TerritoryRecon[] = [];
  const mk = (id: string, label: string): TerritoryRecon => ({
    id,
    label,
    refAccounts: 0,
    ref2025: 0,
    ref2026: 0,
    nelsonAccounts: 0,
    nelson2025: 0,
    nelsonYtd: 0,
    over: false,
  });
  const byId = new Map<string, TerritoryRecon>();
  const get = (id: string, label: string) => {
    let t = byId.get(id);
    if (!t) {
      t = mk(id, label);
      byId.set(id, t);
      terr.push(t);
    }
    return t;
  };
  for (const t of territories ?? []) get(t.id, t.name);
  const idByRaw = new Map((territories ?? []).map((t) => [t.rawName, t.id]));
  for (const p of pins) {
    const id = (p.territoryRaw && idByRaw.get(p.territoryRaw)) || "__ref_other";
    const t = get(id, id === "__ref_other" ? "Pins in no matching folder" : "");
    t.refAccounts++;
    t.ref2025 += p.sales2025;
    t.ref2026 += p.sales2026;
  }
  for (const a of accounts) {
    if (a.y2025 <= 0 && a.yCurrent <= 0) continue;
    const label =
      a.territoryId === OUTSIDE
        ? "Outside territories"
        : a.territoryId === NO_LOCATION
          ? "No location"
          : a.territoryId === NOT_LOADED
            ? "Territories not loaded"
            : "";
    const t = get(a.territoryId, label);
    t.nelsonAccounts++;
    t.nelson2025 += a.y2025;
    t.nelsonYtd += currentValue(a, "ytd");
  }
  for (const t of terr)
    t.over = overThreshold(t.ref2025, t.nelson2025) || overThreshold(t.ref2026, t.nelsonYtd);

  return {
    pinsTotal: pins.length,
    matchedPins,
    matchRate: pins.length ? matchedPins / pins.length : null,
    unmatchedPins,
    nelsonNotOnMap,
    rows,
    overRows: rows.filter((r) => r.over),
    territories: terr,
  };
}
