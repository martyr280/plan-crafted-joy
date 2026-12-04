// Pure name/key helpers for the territory map. Mirrors build_centroids.py nk() exactly.

const PLACE_TOKENS: Record<string, string> = {
  FT: "FORT",
  ST: "SAINT",
  STE: "SAINTE",
  N: "NORTH",
  S: "SOUTH",
  E: "EAST",
  W: "WEST",
  MT: "MOUNT",
  SPGS: "SPRINGS",
  HLS: "HILLS",
};

/** City key part: uppercase, '.'/'-' -> space, drop non [A-Z0-9 ], map abbreviation tokens. */
export function placeNameKey(s: string): string {
  const cleaned = s
    .toUpperCase()
    .replace(/[.-]/g, " ")
    .replace(/[^A-Z0-9 ]/g, "");
  return cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => PLACE_TOKENS[w] ?? w)
    .join(" ");
}

/** Centroid lookup key: `ST|NAME`, or null when city/state is unusable. */
export function placeKey(
  city: string | null | undefined,
  state: string | null | undefined,
): string | null {
  const st = (state ?? "").trim().toUpperCase();
  const c = (city ?? "").trim();
  if (st.length !== 2 || !c) return null;
  const k = placeNameKey(c);
  return k ? `${st}|${k}` : null;
}

const DROP_WORDS = new Set(["LLC", "INC", "CO", "CORP", "CORPORATION", "LTD", "THE", "COMPANY"]);

/** Account match key: uppercase, & -> AND, strip punctuation, drop corporate suffix words. */
export function normalizeAccountName(s: string | null | undefined): string {
  const t = (s ?? "")
    .toUpperCase()
    .replace(/&/g, " AND ")
    .replace(/[^A-Z0-9 ]/g, " ");
  return t
    .split(/\s+/)
    .filter((w) => w && !DROP_WORDS.has(w))
    .join(" ");
}
