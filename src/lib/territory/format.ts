// Display helpers (money style matches the Sales Reports page).
export const money = (v: number | null | undefined) =>
  v === null || v === undefined
    ? "—"
    : v < 0
      ? `($${Math.abs(Math.round(v)).toLocaleString()})`
      : `$${Math.round(v).toLocaleString()}`;

export const pct = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `${(v * 100).toFixed(1)}%`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthName = (m: number) => MONTHS[m - 1] ?? String(m);

/** "Nelson sales report, run for Nov 2026, YTD through Nov" */
export const runPeriodLabel = (year: number, month: number) =>
  `Nelson sales report, run for ${monthName(month)} ${year}, YTD through ${monthName(month)}`;

/** The report's columns are fixed: y2025 and the current-year (2026) ones. Labels never follow the run. */
export const PRIOR_YEAR = 2025;
export const CURRENT_YEAR = 2026;
export const PRIOR_LABEL = String(PRIOR_YEAR);
export const CURRENT_LABEL = String(CURRENT_YEAR);

/** Year-over-year numbers are only meaningful when the latest run is the 2026 report. */
export const isComparableYear = (periodYear: number | null | undefined) =>
  periodYear === CURRENT_YEAR;

export const comparisonUnavailableMessage = (periodYear: number) =>
  `Comparison unavailable: the latest sales report is for ${periodYear}, and this map compares ${PRIOR_LABEL} with ${CURRENT_LABEL}.`;
