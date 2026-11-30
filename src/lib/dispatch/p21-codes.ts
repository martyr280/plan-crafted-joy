/** One physical Nelson route may serve several P21 route codes. */
export function p21CodesOf(route: { p21_route_code?: string | null; code?: string | null }, excluded: string[] = []): string[] {
  const codes = [...new Set(String(route.p21_route_code ?? "").split(",").map((c) => c.trim().toUpperCase()).filter(Boolean))];
  if (!codes.length && route.code?.trim()) codes.push(route.code.trim().toUpperCase());
  const blocked = new Set(excluded.map((c) => c.trim().toUpperCase()));
  return codes.filter((c) => !blocked.has(c));
}

export function cutoffsForCode<T extends { p21_code?: string | null }>(cutoffs: T[], code: string): T[] {
  const normalized = code.trim().toUpperCase();
  return cutoffs.filter((c) => !c.p21_code?.trim() || c.p21_code.trim().toUpperCase() === normalized);
}