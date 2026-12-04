// INTERNAL reconciliation: Nelson's sales report (source of truth) vs the reference map's pin values.
import {
  currentValue,
  isInactive,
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
  ref2025: number | null; // null = a pin in the group has no value (unavailable)
  ref2026: number | null;
  nelson2025: number;
  nelsonYtd: number;
  diff2025: number | null;
  diff2026: number | null;
  /** Some reference value is unavailable, so the comparison is excluded from the threshold flag. */
  incomplete: boolean;
  over: boolean;
};

export type TerritoryRecon = {
  id: string;
  label: string;
  refAccounts: number;
  /** Pins with an unavailable 2025 or 2026 value; left out of the reference totals. */
  refExcluded: number;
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
  /** Pins with an unavailable value, excluded from totals and threshold checks. */
  excludedPins: number;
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
    const incomplete = ps.some((p) => p.sales2025 === null || p.sales2026 === null);
    const ref2025 = incomplete ? null : ps.reduce((s, p) => s + (p.sales2025 ?? 0), 0);
    const ref2026 = incomplete ? null : ps.reduce((s, p) => s + (p.sales2026 ?? 0), 0);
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
      diff2025: ref2025 === null ? null : ref2025 - nelson2025,
      diff2026: ref2026 === null ? null : ref2026 - nelsonYtd,
      incomplete,
      over:
        ref2025 !== null &&
        ref2026 !== null &&
        (overThreshold(ref2025, nelson2025) || overThreshold(ref2026, nelsonYtd)),
    });
  }
  const size = (r: MatchRow) => Math.max(Math.abs(r.diff2025 ?? 0), Math.abs(r.diff2026 ?? 0));
  rows.sort((a, b) => size(b) - size(a));

  const pinKeys = new Set(pins.map((p) => normalizeAccountName(p.name)));
  const nelsonNotOnMap = accounts.filter(
    (a) => !isInactive(a.y2025, a.yCurrent) && !pinKeys.has(a.nameKey),
  );

  // Territory totals: reference by the pin's folder vs Nelson by point-in-polygon.
  const terr: TerritoryRecon[] = [];
  const mk = (id: string, label: string): TerritoryRecon => ({
    id,
    label,
    refAccounts: 0,
    refExcluded: 0,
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
  let excludedPins = 0;
  for (const p of pins) {
    const id = (p.territoryRaw && idByRaw.get(p.territoryRaw)) || "__ref_other";
    const t = get(id, id === "__ref_other" ? "Pins in no matching folder" : "");
    if (p.sales2025 === null || p.sales2026 === null) {
      t.refExcluded++;
      excludedPins++;
      continue;
    }
    t.refAccounts++;
    t.ref2025 += p.sales2025;
    t.ref2026 += p.sales2026;
  }
  for (const a of accounts) {
    if (isInactive(a.y2025, a.yCurrent)) continue;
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
    excludedPins,
    unmatchedPins,
    nelsonNotOnMap,
    rows,
    overRows: rows.filter((r) => r.over),
    territories: terr,
  };
}
