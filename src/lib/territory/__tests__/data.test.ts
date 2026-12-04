import { describe, expect, it } from "vitest";
import { fetchAllRows } from "../../supabase-fetch-all";
import { isMissingTableError } from "../data";
import { monthName, money, pct, runPeriodLabel } from "../format";

describe("isMissingTableError", () => {
  const T = "sales_territories";
  it("recognises the missing-relation codes naming this exact table", () => {
    expect(
      isMissingTableError(
        {
          code: "PGRST205",
          message: `${T}: page starting at 0 failed: Could not find the table 'public.${T}' in the schema cache`,
        },
        T,
      ),
    ).toBe(true);
    expect(
      isMissingTableError({ code: "42P01", message: `relation "public.${T}" does not exist` }, T),
    ).toBe(true);
  });
  it("does not hide other failures", () => {
    // wrong / no code, even with a matching message
    expect(isMissingTableError({ message: `relation "public.${T}" does not exist` }, T)).toBe(
      false,
    );
    expect(
      isMissingTableError({ code: "42501", message: `permission denied for table ${T}` }, T),
    ).toBe(false);
    expect(isMissingTableError(new Error("404 Not Found"), T)).toBe(false);
    expect(isMissingTableError(new Error("schema cache"), T)).toBe(false);
    // right code, other table (incl. one that merely shares a prefix)
    expect(
      isMissingTableError(
        {
          code: "PGRST205",
          message: "Could not find the table 'public.other' in the schema cache",
        },
        T,
      ),
    ).toBe(false);
    expect(
      isMissingTableError(
        { code: "42P01", message: 'relation "public.sales_territories_old" does not exist' },
        T,
      ),
    ).toBe(false);
    expect(isMissingTableError(null, T)).toBe(false);
  });
  it("survives fetchAllRows, which keeps the structured code", async () => {
    const q = {
      order: () => q,
      range: async () => ({
        data: null,
        count: null,
        error: {
          code: "PGRST205",
          message: `Could not find the table 'public.${T}' in the schema cache`,
        },
      }),
    };
    const err = await fetchAllRows(() => q as never, { label: T }).catch((e) => e);
    expect(err.code).toBe("PGRST205");
    expect(isMissingTableError(err, T)).toBe(true);
  });
});

describe("format", () => {
  it("formats money like Sales Reports", () => {
    expect(money(1234.4)).toBe("$1,234");
    expect(money(-1500)).toBe("($1,500)");
    expect(money(null)).toBe("—");
    expect(pct(0.1234)).toBe("12.3%");
    expect(pct(null)).toBe("—");
  });
  it("labels the run period", () => {
    expect(monthName(11)).toBe("Nov");
    expect(runPeriodLabel(2026, 11)).toBe("Nelson sales report, run for Nov 2026, YTD through Nov");
  });
});
