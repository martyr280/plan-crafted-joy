import { beforeEach, describe, expect, it, vi } from "vitest";

const st = vi.hoisted(() => ({
  tables: [] as string[],
  selects: [] as string[],
  batches: [] as string[][],
  failOnBatch: -1,
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (t: string) => {
      st.tables.push(t);
      const q: any = {
        select: (c: string) => { st.selects.push(c); return q; },
        in: async (col: string, batch: string[]) => {
          expect(col).toBe("full_sku");
          const n = st.batches.push(batch) - 1;
          if (n === st.failOnBatch) return { data: null, error: { message: "raw db text: URI too long" } };
          return {
            data: batch.map((s) => ({ full_sku: s, image_url: `https://img/${s}.jpg`, status: "reachable" })),
            error: null,
          };
        },
      };
      return q;
    },
  },
}));

import { fetchImageCacheForSkus } from "../pricer.server";

beforeEach(() => { st.tables = []; st.selects = []; st.batches = []; st.failOnBatch = -1; });

const skus = (n: number) => Array.from({ length: n }, (_, i) => `SKU${i}`);

describe("fetchImageCacheForSkus", () => {
  it("requests 1,200 SKUs in batches of <=300 and returns every result", async () => {
    const res = await fetchImageCacheForSkus(skus(1200));
    expect(st.batches.length).toBe(4);
    expect(st.batches.every((b) => b.length <= 300)).toBe(true);
    expect(new Set(st.tables)).toEqual(new Set(["sku_image_cache"]));
    expect(new Set(st.selects)).toEqual(new Set(["full_sku,image_url,status"]));
    expect(res.size).toBe(1200);
    expect(res.get("SKU1199")).toEqual({ image_url: "https://img/SKU1199.jpg", status: "reachable" });
  });

  it("requests SKUs beyond the old 5,000 cut-off (5,600 SKUs, deduped)", async () => {
    const input = skus(5600);
    const res = await fetchImageCacheForSkus([...input, ...input.slice(0, 50)]);
    const requested = st.batches.flat();
    expect(requested.length).toBe(5600);
    expect(new Set(requested)).toEqual(new Set(input));
    expect(st.batches.every((b) => b.length <= 300)).toBe(true);
    expect(res.size).toBe(5600);
    expect(res.has("SKU5599")).toBe(true);
  });

  it("an error on one batch throws the plain message, not the DB text", async () => {
    st.failOnBatch = 2;
    const err = await fetchImageCacheForSkus(skus(1200)).then(() => null, (e) => e as Error);
    expect(err?.message).toBe("Couldn't read the image cache. Try again.");
  });

  it("no SKUs means no reads", async () => {
    expect((await fetchImageCacheForSkus([])).size).toBe(0);
    expect(st.batches.length).toBe(0);
  });
});
