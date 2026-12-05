// Server-only helpers for the Pricer module: family derivation, image probing,
// PDF rendering. Never import this from client code.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const PRICE_LEVELS = ["list", "l1", "l2", "l3", "l4", "l5"] as const;
export type PriceLevel = (typeof PRICE_LEVELS)[number];
export const LEVEL_LABEL: Record<PriceLevel, string> = {
  list: "List",
  l1: "L1",
  l2: "L2",
  l3: "L3",
  l4: "L4",
  l5: "L5",
};
export const LEVEL_COLUMN: Record<PriceLevel, string> = {
  list: "list_price",
  l1: "price_l1",
  l2: "price_l2",
  l3: "price_l3",
  l4: "price_l4",
  l5: "price_l5",
};

const IMAGE_BASE = "https://ndiofficefurniture.net/images";

// Longest common alphabetic prefix across SKUs in the same group. Numbers stay,
// trailing color/finish letters fall off (e.g. PL102APN, PL102CGY -> PL102).
function commonPrefix(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  let prefix = items[0];
  for (const s of items.slice(1)) {
    let i = 0;
    while (i < prefix.length && i < s.length && prefix[i] === s[i]) i++;
    prefix = prefix.slice(0, i);
  }
  // Trim trailing trailing alpha-only chunk if the original SKUs end in
  // letters (the "finish" suffix). Keeps numeric/alphanumeric stems intact.
  const trimmed = prefix.replace(/[A-Za-z]+$/, "");
  return trimmed.length >= 2 ? trimmed : prefix;
}

export type FamilyRow = {
  id: string;
  item: string;
  mfg?: string | null;
  category?: string | null;
  list_price?: number | null;
  price_l1?: number | null;
  price_l2?: number | null;
  price_l3?: number | null;
  price_l4?: number | null;
  price_l5?: number | null;
};

function priceTupleKey(r: FamilyRow): string {
  return [
    r.mfg ?? "",
    r.category ?? "",
    r.list_price ?? "",
    r.price_l1 ?? "",
    r.price_l2 ?? "",
    r.price_l3 ?? "",
    r.price_l4 ?? "",
    r.price_l5 ?? "",
  ].join("|");
}

// Model stem = item minus its trailing run of letters (the finish suffix).
// Only valid when what is left is >= 4 chars and ends in a digit.
function modelStem(item: string): string | null {
  const stem = item.replace(/[A-Za-z]+$/, "");
  return stem.length >= 4 && /\d$/.test(stem) ? stem : null;
}

// Rows from ONE price group sharing a label. level 0 = whole group, 1 =
// model-stem cluster, 2 = a single row on its own item (never demoted).
type FamilyUnit = { label: string; level: 0 | 1 | 2; members: FamilyRow[] };

const ownItemUnit = (m: FamilyRow): FamilyUnit => ({ label: m.item, level: 2, members: [m] });

// Level 1: same-stem members of one price group; a cluster of 1 keeps its item.
function stemUnits(members: FamilyRow[]): FamilyUnit[] {
  const clusters = new Map<string, FamilyRow[]>();
  const units: FamilyUnit[] = [];
  for (const m of members) {
    const stem = modelStem(m.item);
    if (stem == null) { units.push(ownItemUnit(m)); continue; }
    const arr = clusters.get(stem);
    if (arr) arr.push(m);
    else clusters.set(stem, [m]);
  }
  for (const [stem, cluster] of clusters) {
    units.push(cluster.length >= 2 ? { label: stem, level: 1, members: cluster } : ownItemUnit(cluster[0]));
  }
  return units;
}

/**
 * Pure family labelling. Groups by (mfg, category, list, L1..L5) and never lets
 * one label span more than one price group. Each group walks a ladder:
 *   0. the whole group shares commonPrefix, if it is >= 4 chars and >= 60% of
 *      the group's shortest item;
 *   1. otherwise (or if that label collides with another price group) the group
 *      splits into model-stem clusters: stem = item minus its trailing letters,
 *      valid only if >= 4 chars and ending in a digit. A cluster of >= 2 shares
 *      the stem; every other member keeps its own item;
 *   2. a stem cluster whose label is also claimed by another price group (or is
 *      another group's own item) falls back to own items, that cluster only.
 * Colliding units are demoted one level per pass until stable; own items are
 * unique in price_list and are never demoted. Singleton groups keep their own
 * item. Returns id -> item_short.
 */
export function computeFamilyLabels(rows: FamilyRow[]): Map<string, string> {
  const groups = new Map<string, FamilyRow[]>();
  for (const r of rows) {
    const k = priceTupleKey(r);
    const arr = groups.get(k);
    if (arr) arr.push(r);
    else groups.set(k, [r]);
  }

  const units = new Map<string, FamilyUnit[]>();
  for (const [k, members] of groups) {
    if (members.length === 1) { units.set(k, [ownItemUnit(members[0])]); continue; }
    const items = members.map((m) => m.item);
    const name = commonPrefix(items) || "";
    const shortest = Math.min(...items.map((s) => s.length));
    const passes = name.length >= 4 && name.length >= 0.6 * shortest;
    units.set(k, passes ? [{ label: name, level: 0, members }] : stemUnits(members));
  }

  // Labels claimed by more than one price group. Linear in rows per call.
  const collisions = () => {
    const owners = new Map<string, Set<string>>();
    for (const [k, us] of units) {
      for (const u of us) {
        const set = owners.get(u.label) ?? new Set<string>();
        set.add(k);
        owners.set(u.label, set);
      }
    }
    const bad = new Set<string>();
    for (const [label, set] of owners) if (set.size > 1) bad.add(label);
    return bad;
  };

  // Each pass demotes at least one shared unit by one level, and a row can be
  // demoted twice at most, so this terminates within 2 * rows.length passes.
  for (let pass = 0; pass <= 2 * rows.length; pass++) {
    const bad = collisions();
    const fixable = (u: FamilyUnit) => u.level < 2 && bad.has(u.label);
    let demoted = false;
    for (const [k, us] of units) {
      if (!us.some(fixable)) continue;
      demoted = true;
      units.set(
        k,
        us.flatMap((u) => (!fixable(u) ? [u] : u.level === 0 ? stemUnits(u.members) : u.members.map(ownItemUnit))),
      );
    }
    if (!demoted) break;
  }
  const stillBad = collisions();
  const remaining = [...units.values()].flat().filter((u) => u.level < 2 && stillBad.has(u.label));
  if (remaining.length > 0) {
    throw new Error(`computeFamilyLabels: ${remaining.length} shared labels still span more than one price group`);
  }

  const labelOf = new Map<string, string>();
  for (const us of units.values()) for (const u of us) for (const m of u.members) labelOf.set(m.id, u.label);
  const out = new Map<string, string>();
  for (const members of groups.values()) for (const m of members) out.set(m.id, labelOf.get(m.id)!);
  return out;
}

export type RecomputeFamiliesResult = { updated: number; failed: number; changed: number; cap: number; skipped?: string };


export async function recomputeFamilies(opts?: { force?: boolean }): Promise<RecomputeFamiliesResult> {
  // Complete-or-throw: every price_list row, not PostgREST's 1,000-row cap.
  const { fetchAllRows } = await import("./supabase-fetch-all");
  const rows = await fetchAllRows<any>(
    () =>
      supabaseAdmin
        .from("price_list")
        .select("id,item,mfg,category,list_price,price_l1,price_l2,price_l3,price_l4,price_l5,item_short", { count: "exact" }) as any,
    { label: "recomputeFamilies price_list", orderBy: [{ column: "id" }], concurrency: 4 },
  );

  const labels = computeFamilyLabels(rows as FamilyRow[]);
  const changed: { id: string; item_short: string }[] = [];
  for (const r of rows) {
    const next = labels.get(r.id as string)!;
    if ((r.item_short ?? null) !== next) changed.push({ id: r.id as string, item_short: next });
  }

  // Change cap: a mass relabel needs an explicitly approved forced run.
  const cap = Math.max(500, Math.floor(rows.length * 0.05));
  if (changed.length > cap && !opts?.force) {
    const skipped = `family relabel would change ${changed.length} of ${rows.length} rows (cap ${cap}); nothing written`;
    console.warn(`[pricer.families] ${skipped}`);
    return { updated: 0, failed: 0, changed: changed.length, cap, skipped };
  }

  let updated = 0;
  let failed = 0;
  const CONCURRENCY = 25;
  for (let i = 0; i < changed.length; i += 500) {
    const batch = changed.slice(i, i + 500);
    for (let j = 0; j < batch.length; j += CONCURRENCY) {
      const results = await Promise.all(
        batch.slice(j, j + CONCURRENCY).map(async (u) => {
          try {
            const { error } = await supabaseAdmin.from("price_list").update({ item_short: u.item_short }).eq("id", u.id);
            return !error;
          } catch {
            return false;
          }
        }),
      );
      for (const ok of results) ok ? updated++ : failed++;
    }
  }
  if (failed > 0) {
    throw new Error(`recomputeFamilies: ${failed} of ${changed.length} updates failed (${updated} succeeded)`);
  }
  return { updated, failed, changed: changed.length, cap };
}

export async function probeImage(sku: string): Promise<"reachable" | "not_found" | "error"> {
  const url = `${IMAGE_BASE}/${sku}.jpg`;
  try {
    const res = await fetch(url, { method: "HEAD" });
    return res.ok ? "reachable" : "not_found";
  } catch {
    return "error";
  }
}

export async function probeFamily(familyItems: string[]): Promise<{ sku: string; status: string } | null> {
  for (const sku of familyItems) {
    const url = `${IMAGE_BASE}/${sku}.jpg`;
    const status = await probeImage(sku);
    await supabaseAdmin
      .from("sku_image_cache")
      .upsert({ full_sku: sku, image_url: url, status, checked_at: new Date().toISOString() });
    if (status === "reachable") return { sku, status };
  }
  return null;
}

export function imageUrlFor(sku: string): string {
  return `${IMAGE_BASE}/${sku}.jpg`;
}

const IMAGE_CACHE_BATCH = 300;
const IMAGE_CACHE_CONCURRENCY = 4;

// Reads sku_image_cache for every SKU in bounded .in() batches (a single huge
// .in() URL can fail). Any failed batch throws, so callers never render a
// partial cache as "no image".
export async function fetchImageCacheForSkus(
  skus: string[],
): Promise<Map<string, { image_url: string; status: string }>> {
  const unique = Array.from(new Set(skus));
  const batches: string[][] = [];
  for (let i = 0; i < unique.length; i += IMAGE_CACHE_BATCH) batches.push(unique.slice(i, i + IMAGE_CACHE_BATCH));
  const out = new Map<string, { image_url: string; status: string }>();
  for (let i = 0; i < batches.length; i += IMAGE_CACHE_CONCURRENCY) {
    const results = await Promise.all(
      batches.slice(i, i + IMAGE_CACHE_CONCURRENCY).map((batch) =>
        supabaseAdmin.from("sku_image_cache").select("full_sku,image_url,status").in("full_sku", batch),
      ),
    );
    for (const { data, error } of results) {
      if (error) throw new Error("Couldn't read the image cache. Try again.");
      for (const c of data ?? [])
        out.set(c.full_sku as string, { image_url: c.image_url as string, status: c.status as string });
    }
  }
  return out;
}

export type PricerRow = {
  item_short: string;
  rep_item: string;
  description: string | null;
  finishes: string[];
  list_price: number | null;
  l1: number | null;
  l2: number | null;
  l3: number | null;
  l4: number | null;
  l5: number | null;
  image_url: string | null;
};

// One PDF with ~10k families cannot finish rendering in the Worker; fail fast
// with a message that tells the user how to narrow the sheet.
export const PDF_MAX_FAMILIES = 2500;
export function assertPdfFamilyCount(n: number): void {
  if (n > PDF_MAX_FAMILIES) {
    throw new Error(`This price sheet has ${n.toLocaleString("en-US")} families, which is too many for one PDF (limit ${PDF_MAX_FAMILIES.toLocaleString("en-US")}). Narrow it with Manufacturer, Category or Search and try again.`);
  }
}

export async function loadPricerRows(filters: {
  category?: string | null;
  mfg?: string | null;
  search?: string | null;
}): Promise<PricerRow[]> {
  const { fetchAllRows } = await import("./supabase-fetch-all");
  const rows = await fetchAllRows<any>(
    () => {
      let q = supabaseAdmin
        .from("price_list")
        .select("item,item_short,description,mfg,category,list_price,price_l1,price_l2,price_l3,price_l4,price_l5", { count: "exact" })
        .not("item_short", "is", null);
      if (filters.category) q = q.eq("category", filters.category);
      if (filters.mfg) q = q.eq("mfg", filters.mfg);
      if (filters.search) {
        const esc = filters.search.replace(/[%,()]/g, " ");
        q = q.or(`item.ilike.%${esc}%,item_short.ilike.%${esc}%,description.ilike.%${esc}%`);
      }
      return q as any;
    },
    { label: "loadPricerRows price_list", orderBy: [{ column: "item_short" }, { column: "item" }, { column: "id" }], concurrency: 4 },
  );

  // Cached image lookups for all candidate SKUs
  const cacheMap = await fetchImageCacheForSkus(rows.map((r) => r.item as string));

  const { data: overrides } = await supabaseAdmin
    .from("sku_family_image_overrides")
    .select("item_short,image_path");
  const overrideMap = new Map<string, string>();
  for (const o of overrides ?? []) overrideMap.set(o.item_short as string, o.image_path as string);

  const families = new Map<string, PricerRow>();
  for (const r of rows) {
    const itemShort = r.item_short as string;
    let fam = families.get(itemShort);
    if (!fam) {
      fam = {
        item_short: itemShort,
        rep_item: r.item as string,
        description: r.description as string | null,
        finishes: [],
        list_price: r.list_price as number | null,
        l1: r.price_l1 as number | null,
        l2: r.price_l2 as number | null,
        l3: r.price_l3 as number | null,
        l4: r.price_l4 as number | null,
        l5: r.price_l5 as number | null,
        image_url: null,
      };
      families.set(itemShort, fam);
    }
    // Finish suffix is what's left after stripping item_short prefix
    const fullSku = r.item as string;
    const suffix = fullSku.startsWith(itemShort) ? fullSku.slice(itemShort.length) : fullSku;
    if (suffix && !fam.finishes.includes(suffix)) fam.finishes.push(suffix);

    if (!fam.image_url) {
      const ovr = overrideMap.get(itemShort);
      if (ovr) {
        fam.image_url = ovr.startsWith("http")
          ? ovr
          : `${process.env.SUPABASE_URL}/storage/v1/object/public/pricer-images/${ovr}`;
      } else {
        const c = cacheMap.get(fullSku);
        if (c && c.status === "reachable") fam.image_url = c.image_url;
      }
    }
  }
  return Array.from(families.values());
}
