import { describe, expect, it } from "vitest";
import { normalizeAccountName, placeKey, placeNameKey } from "../names";

describe("placeNameKey (mirrors build_centroids.py nk)", () => {
  it("uppercases, strips punctuation and maps abbreviation tokens", () => {
    expect(placeNameKey("St. Louis")).toBe("SAINT LOUIS");
    expect(placeNameKey("Ft-Worth")).toBe("FORT WORTH");
    expect(placeNameKey("Mt Pleasant")).toBe("MOUNT PLEASANT");
    expect(placeNameKey("N. Little Rock")).toBe("NORTH LITTLE ROCK");
    expect(placeNameKey("Colorado Spgs")).toBe("COLORADO SPRINGS");
    expect(placeNameKey("Beverly Hls")).toBe("BEVERLY HILLS");
    expect(placeNameKey("Ste Genevieve")).toBe("SAINTE GENEVIEVE");
    expect(placeNameKey("S W E")).toBe("SOUTH WEST EAST");
  });
  it("drops non alphanumerics other than . and - which become spaces", () => {
    expect(placeNameKey("O'Fallon")).toBe("OFALLON");
    expect(placeNameKey("Winston-Salem")).toBe("WINSTON SALEM");
    expect(placeNameKey("  Saint   Paul ")).toBe("SAINT PAUL");
  });
  it("builds ST|NAME keys", () => {
    expect(placeKey("Houston", "tx")).toBe("TX|HOUSTON");
    expect(placeKey("Houston", null)).toBeNull();
    expect(placeKey("", "TX")).toBeNull();
    expect(placeKey("Houston", "Texas")).toBeNull();
  });
});

describe("normalizeAccountName", () => {
  it("handles & and suffix words", () => {
    expect(normalizeAccountName("Wells & Kimich, Inc.")).toBe("WELLS AND KIMICH");
    expect(normalizeAccountName("The Office Guy LLC")).toBe("OFFICE GUY");
    expect(normalizeAccountName("Acme Co. Corporation Ltd")).toBe("ACME");
    expect(normalizeAccountName("Smith Company")).toBe("SMITH");
  });
  it("matches across punctuation differences", () => {
    expect(normalizeAccountName("A.B.C. Furniture")).toBe(normalizeAccountName("A B C FURNITURE"));
    expect(normalizeAccountName(null)).toBe("");
  });
});
