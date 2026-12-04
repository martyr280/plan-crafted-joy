// Pure point-in-polygon for GeoJSON Polygon / MultiPolygon (lon/lat order, holes supported).

export type Ring = number[][];
export type PolygonCoords = Ring[];
export type TerritoryGeometry =
  | { type: "Polygon"; coordinates: PolygonCoords }
  | { type: "MultiPolygon"; coordinates: PolygonCoords[] };

function inRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Inside the outer ring and outside every hole. */
export function inPolygon(lon: number, lat: number, rings: PolygonCoords): boolean {
  if (!rings.length || !inRing(lon, lat, rings[0])) return false;
  for (let h = 1; h < rings.length; h++) if (inRing(lon, lat, rings[h])) return false;
  return true;
}

export function inGeometry(
  lon: number,
  lat: number,
  g: TerritoryGeometry | null | undefined,
): boolean {
  if (!g || !Array.isArray(g.coordinates)) return false;
  if (g.type === "Polygon") return inPolygon(lon, lat, g.coordinates);
  if (g.type === "MultiPolygon") return g.coordinates.some((p) => inPolygon(lon, lat, p));
  return false;
}

/** Id of the first territory containing the point, or null. */
export function findTerritory<T extends { id: string; geometry: TerritoryGeometry }>(
  lon: number,
  lat: number,
  territories: T[],
): T | null {
  for (const t of territories) if (inGeometry(lon, lat, t.geometry)) return t;
  return null;
}
