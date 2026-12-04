// DEV ONLY. Reached only through `import.meta.env.DEV && VITE_TERRITORY_FIXTURE === "1"` guards, so
// production builds drop the dynamic import. Files are fetched at runtime from a dev-server middleware
// (see vite.config.ts); they are never imported or bundled.
import type { Pin, SalesRow, Territory } from "./accounts";
import type { SalesData } from "./data";

type FixtureFeature = {
  properties: { kml_id?: string; name: string; raw_name: string; rep_label: string };
  geometry: Territory["geometry"];
};
type FixturePin = {
  name: string;
  folder?: string | null;
  territory_raw?: string | null;
  sales_2025?: number | null;
  sales_2026?: number | null;
  lat: number;
  lon: number;
};

const get = async (name: string) => {
  const res = await fetch(`/__dev-fixture/${name}`);
  if (!res.ok) throw new Error(`dev fixture ${name} unavailable`);
  return res.json();
};

export async function fixtureSales(): Promise<SalesData> {
  const rows = (await get("sales_rows.json")) as SalesRow[];
  return { run: { id: "dev-fixture", periodYear: 2026, periodMonth: 11 }, rows };
}

export async function fixtureTerritories(): Promise<Territory[]> {
  const g = await get("territories.geojson");
  return (g.features as FixtureFeature[]).map((f, i) => ({
    id: String(f.properties.kml_id ?? i),
    name: f.properties.name,
    rawName: f.properties.raw_name,
    repLabel: f.properties.rep_label,
    geometry: f.geometry,
  }));
}

export async function fixturePins(): Promise<Pin[]> {
  const pins = (await get("reference_pins.json")) as FixturePin[];
  return pins.map((p) => ({
    name: p.name,
    folder: p.folder ?? null,
    territoryRaw: p.territory_raw ?? null,
    sales2025: p.sales_2025 == null ? null : Number(p.sales_2025),
    sales2026: p.sales_2026 == null ? null : Number(p.sales_2026),
    lat: Number(p.lat),
    lon: Number(p.lon),
  }));
}
