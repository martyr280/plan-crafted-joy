import { describe, expect, it } from "vitest";
import { isMissingTableError } from "../data";
import { monthName, money, pct, runPeriodLabel } from "../format";

describe("isMissingTableError", () => {
  it("recognises a not-yet-created table", () => {
    expect(
      isMissingTableError(
        new Error(
          "sales_territories: page starting at 0 failed: Could not find the table 'public.sales_territories' in the schema cache",
        ),
      ),
    ).toBe(true);
    expect(isMissingTableError({ message: 'relation "public.x" does not exist' })).toBe(true);
    expect(isMissingTableError(new Error("x failed: PGRST205"))).toBe(true);
  });
  it("does not hide real failures", () => {
    expect(
      isMissingTableError(new Error("sales_territories: page starting at 0 failed: JWT expired")),
    ).toBe(false);
    expect(isMissingTableError(new Error("network down"))).toBe(false);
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
