import { describe, expect, it } from "vitest";
import { fetchAllRows } from "../../supabase-fetch-all";
import { isMissingTableError } from "../data";
import {
  comparisonUnavailableMessage,
  CURRENT_LABEL,
  isComparableYear,
  monthName,
  money,
  pct,
  PRIOR_LABEL,
  runPeriodLabel,
} from "../format";

describe("isMissingTableError", () => {
  const T = "sales_territories";
  const pg = (code: string, pgMessage: string, label = T) => ({
    code,
    pgMessage,
    // what fetchAllRows puts in Error.message: the label (= table name) prefix + the original text
    message: `${label}: page starting at 0 failed: ${pgMessage}`,
  });
  it("matches the exact table by structured code and the original message", () => {
    expect(
      isMissingTableError(
        pg("PGRST205", `Could not find the table 'public.${T}' in the schema cache`),
        T,
      ),
    ).toBe(true);
    expect(
      isMissingTableError(pg("PGRST205", `Could not find the table '${T}' in the schema cache`), T),
    ).toBe(true);
    expect(isMissingTableError(pg("42P01", `relation "public.${T}" does not exist`), T)).toBe(true);
    expect(isMissingTableError(pg("42P01", `relation "${T}" does not exist`), T)).toBe(true);
  });
  it("ignores the label prefix: another missing table is not this one", () => {
    expect(
      isMissingTableError(
        pg("PGRST205", "Could not find the table 'public.other' in the schema cache"),
        T,
      ),
    ).toBe(false);
    expect(isMissingTableError(pg("42P01", 'relation "public.other" does not exist'), T)).toBe(
      false,
    );
  });
  it("rejects a wrong code, a table that only shares the name prefix, and unquoted names", () => {
    expect(isMissingTableError(pg("42501", `relation "public.${T}" does not exist`), T)).toBe(
      false,
    );
    expect(isMissingTableError(pg("42501", `permission denied for table ${T}`), T)).toBe(false);
    expect(isMissingTableError(pg("42P01", `relation "public.${T}_old" does not exist`), T)).toBe(
      false,
    );
    expect(
      isMissingTableError(
        pg("PGRST205", `Could not find the table 'public.${T}_x' in the schema cache`),
        T,
      ),
    ).toBe(false);
    expect(isMissingTableError(pg("42P01", `relation public.${T} does not exist`), T)).toBe(false);
    expect(isMissingTableError({ message: `relation "public.${T}" does not exist` }, T)).toBe(
      false,
    );
    expect(
      isMissingTableError({ code: "42P01", message: `relation "public.${T}" does not exist` }, T),
    ).toBe(false);
    expect(isMissingTableError(new Error("404 Not Found"), T)).toBe(false);
    expect(isMissingTableError(null, T)).toBe(false);
  });
  it("survives fetchAllRows: other missing table with this label is false, exact table is true", async () => {
    const failing = (message: string) => {
      const q = {
        order: () => q,
        range: async () => ({ data: null, count: null, error: { code: "PGRST205", message } }),
      };
      return q;
    };
    const exact = await fetchAllRows(
      () => failing(`Could not find the table 'public.${T}' in the schema cache`) as never,
      { label: T },
    ).catch((e) => e);
    expect(exact.code).toBe("PGRST205");
    expect(exact.pgMessage).toBe(`Could not find the table 'public.${T}' in the schema cache`);
    expect(isMissingTableError(exact, T)).toBe(true);
    const other = await fetchAllRows(
      () => failing("Could not find the table 'public.other' in the schema cache") as never,
      { label: T },
    ).catch((e) => e);
    expect(other.message).toContain(T); // the prefixed message mentions the table...
    expect(isMissingTableError(other, T)).toBe(false); // ...but the original does not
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

describe("fixed year labels", () => {
  it("are fixed strings that never follow the run", () => {
    expect(PRIOR_LABEL).toBe("2025");
    expect(CURRENT_LABEL).toBe("2026");
  });
  it("compare only a 2026 run; any other run is unavailable", () => {
    expect(isComparableYear(2026)).toBe(true);
    expect(isComparableYear(2027)).toBe(false);
    expect(isComparableYear(2025)).toBe(false);
    expect(isComparableYear(null)).toBe(false);
    expect(isComparableYear(undefined)).toBe(false);
    expect(comparisonUnavailableMessage(2027)).toBe(
      "Comparison unavailable: the latest sales report is for 2027, and this map compares 2025 with 2026.",
    );
  });
});
