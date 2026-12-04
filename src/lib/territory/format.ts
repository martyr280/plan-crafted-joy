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

export type YearLabels = { cur: string; prev: string; fixedColumns: boolean };

/** Year labels derived from the run. The data columns are the report's fixed y2025 / current-year ones. */
export const yearLabels = (periodYear: number | null | undefined): YearLabels => {
  const y = periodYear ?? 2026;
  return { cur: String(y), prev: String(y - 1), fixedColumns: y !== 2026 };
};

export const FIXED_COLUMNS_NOTE =
  'Note: the comparison columns are the sales report\'s fixed "2025" column and its current-year column; year labels here follow the run, not the column names.';
