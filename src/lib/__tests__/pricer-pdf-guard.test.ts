import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));

import { PDF_MAX_FAMILIES, assertPdfFamilyCount } from "@/lib/pricer.server";

describe("assertPdfFamilyCount", () => {
  it("limit is 2,500 families", () => {
    expect(PDF_MAX_FAMILIES).toBe(2500);
  });

  it("passes at or under the limit", () => {
    expect(() => assertPdfFamilyCount(2138)).not.toThrow();
    expect(() => assertPdfFamilyCount(2500)).not.toThrow();
  });

  it("throws over the limit with a message that says how to narrow", () => {
    expect(() => assertPdfFamilyCount(2501)).toThrow(
      "This price sheet has 2,501 families, which is too many for one PDF (limit 2,500). Narrow it with Manufacturer, Category or Search and try again.",
    );
    expect(() => assertPdfFamilyCount(10263)).toThrow(
      "This price sheet has 10,263 families, which is too many for one PDF (limit 2,500). Narrow it with Manufacturer, Category or Search and try again.",
    );
  });
});
