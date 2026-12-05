import { describe, expect, it } from "vitest";
import { csvSafe } from "../reports";

describe("csvSafe", () => {
  it("prefixes formula-leading text", () => {
    for (const v of ["=cmd()", "+1", "-2+3", "@SUM(A1)", "\tx"]) expect(csvSafe(v)).toBe(`'${v}`);
  });
  it("leaves ordinary text alone", () => {
    expect(csvSafe("Route 12")).toBe("Route 12");
  });
});
