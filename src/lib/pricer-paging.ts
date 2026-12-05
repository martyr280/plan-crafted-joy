// Pure client-side paging helpers for the Pricer page (no React, no server
// imports). Filtering is always applied to the full list BEFORE slicing, so a
// search works across all pages.

export const PRICER_PAGE_SIZE = 100;

function safeSize(size: number): number {
  return Number.isFinite(size) && size >= 1 ? Math.floor(size) : PRICER_PAGE_SIZE;
}

export function pageCount(total: number, size: number = PRICER_PAGE_SIZE): number {
  if (!Number.isFinite(total) || total <= 0) return 1;
  return Math.max(1, Math.ceil(total / safeSize(size)));
}

export function clampPage(page: number, total: number, size: number = PRICER_PAGE_SIZE): number {
  if (!Number.isFinite(page)) return 1;
  return Math.min(Math.max(1, Math.floor(page)), pageCount(total, size));
}

// 1-based page, clamped into range.
export function pageSlice<T>(rows: T[], page: number, size: number = PRICER_PAGE_SIZE): T[] {
  const s = safeSize(size);
  const p = clampPage(page, rows.length, s);
  return rows.slice((p - 1) * s, p * s);
}

// 1-based display numbers ("Showing from-to of total"); 0/0 when empty.
export function pageRange(page: number, total: number, size: number = PRICER_PAGE_SIZE): { from: number; to: number } {
  if (!Number.isFinite(total) || total <= 0) return { from: 0, to: 0 };
  const s = safeSize(size);
  const p = clampPage(page, total, s);
  return { from: (p - 1) * s + 1, to: Math.min(p * s, total) };
}

// Case-insensitive "contains" on any picked field. Empty query returns all rows.
export function filterBySearch<T>(rows: T[], query: string, pick: (r: T) => string[]): T[] {
  const q = (query ?? "").trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) => pick(r).some((v) => String(v ?? "").toLowerCase().includes(q)));
}
