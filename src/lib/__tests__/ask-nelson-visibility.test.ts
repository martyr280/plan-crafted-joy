import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { countTable, queryTable } from "../ask-nelson.server";

// Chainable stub: every builder method returns the same thenable, which resolves to `result`.
function fakeDb(result: unknown) {
  const q: any = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === "then") return (res: (v: unknown) => void) => res(result);
      return () => q;
    },
  });
  return { from: () => q } as any;
}

const NOTE = "No rows returned to this user: either none match or this user's role can't read this table. Don't say none exist.";

describe("Ask Nelson visibility_note", () => {
  it("queryTable adds the note on zero rows only", async () => {
    const empty = await queryTable({ table: "orders" }, fakeDb({ data: [], error: null }));
    expect(empty.rows).toEqual([]);
    expect((empty as any).visibility_note).toBe(NOTE);
    const some = await queryTable({ table: "orders" }, fakeDb({ data: [{ id: "1" }], error: null }));
    expect(some.rowCount).toBe(1);
    expect(some).not.toHaveProperty("visibility_note");
  });

  it("countTable adds the note on count 0 only", async () => {
    const zero = await countTable({ table: "orders" }, fakeDb({ count: 0, error: null }));
    expect(zero.count).toBe(0);
    expect((zero as any).visibility_note).toBe(NOTE);
    const some = await countTable({ table: "orders" }, fakeDb({ count: 3, error: null }));
    expect(some.count).toBe(3);
    expect(some).not.toHaveProperty("visibility_note");
  });

  it("system prompt rule 2 uses the new zero-rows reply and keeps the ungrounded fallback", () => {
    const src = readFileSync("src/lib/ask-nelson.functions.ts", "utf8");
    expect(src).toContain(
      "I can't see any matching data. Either none exists or your role doesn't have access to it. If you expect it to be there, ask an admin.",
    );
    expect(src).toContain("I don't know based on the data I can see.");
  });
});
