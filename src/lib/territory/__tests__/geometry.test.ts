import { describe, expect, it } from "vitest";
import {
  findTerritory,
  fitPoints,
  geometryPoints,
  inGeometry,
  type TerritoryGeometry,
} from "../geometry";

const square = (a: number, b: number) => [
  [a, a],
  [b, a],
  [b, b],
  [a, b],
  [a, a],
];
const poly: TerritoryGeometry = { type: "Polygon", coordinates: [square(0, 10), square(4, 6)] };
const multi: TerritoryGeometry = {
  type: "MultiPolygon",
  coordinates: [[square(0, 2)], [square(20, 30), square(24, 26)]],
};

describe("inGeometry", () => {
  it("Polygon: inside, outside, and in a hole", () => {
    expect(inGeometry(1, 1, poly)).toBe(true);
    expect(inGeometry(11, 5, poly)).toBe(false);
    expect(inGeometry(5, 5, poly)).toBe(false);
  });
  it("MultiPolygon: any member, honouring holes", () => {
    expect(inGeometry(1, 1, multi)).toBe(true);
    expect(inGeometry(21, 21, multi)).toBe(true);
    expect(inGeometry(25, 25, multi)).toBe(false);
    expect(inGeometry(10, 10, multi)).toBe(false);
  });
  it("is safe on bad input", () => {
    expect(inGeometry(1, 1, null)).toBe(false);
    expect(inGeometry(1, 1, { type: "Polygon", coordinates: [] })).toBe(false);
  });
  it("findTerritory returns the first containing territory or null", () => {
    const ts = [
      { id: "a", geometry: multi },
      { id: "b", geometry: poly },
    ];
    expect(findTerritory(1, 1, ts)?.id).toBe("a");
    expect(findTerritory(8, 8, ts)?.id).toBe("b");
    expect(findTerritory(50, 50, ts)).toBeNull();
  });
});

describe("fitPoints", () => {
  const poly = {
    type: "Polygon" as const,
    coordinates: [
      [
        [-100, 30],
        [-90, 30],
        [-90, 40],
        [-100, 30],
      ],
    ],
  };
  it("fits to territory outlines when loaded", () => {
    expect(geometryPoints(poly)).toHaveLength(4);
    expect(fitPoints([{ geometry: poly }], [[34, -118]])).toEqual(geometryPoints(poly));
  });
  it("else trims accounts to the contiguous US", () => {
    const pts: [number, number][] = [
      [34, -118.5 + 40],
      [18, -66],
      [38, -90],
      [21, -157],
    ];
    expect(fitPoints([], pts)).toEqual([
      [34, -78.5],
      [38, -90],
    ]);
    expect(fitPoints([], [[18, -66]])).toEqual([[18, -66]]);
  });
});
