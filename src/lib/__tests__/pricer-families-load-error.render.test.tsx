// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";

const ports = vi.hoisted(() => ({ list: vi.fn(), toastError: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: ports.toastError, success: vi.fn(), dismiss: vi.fn() } }));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (opts: unknown) => ({ options: opts }) }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/pricer.functions", () => ({
  recomputeSkuFamilies: vi.fn(), listSkuFamilies: ports.list, updateFamilyPrices: vi.fn(),
  probeFamilyImage: vi.fn(), listFamilyImages: vi.fn(), generatePricerPdf: vi.fn(),
  listPricerPublications: vi.fn(async () => ({ publications: [] })), listPricerFilters: vi.fn(async () => ({ categories: [], mfgs: [] })),
}));
vi.mock("@/lib/p21.functions", () => ({ syncPricerFromP21: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { Route } from "@/routes/_app.pricer";

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const fam = (n: number) => Array.from({ length: n }, (_, i) => ({
  item_short: `FAM${String(i).padStart(4, "0")}`, rep: { description: "d", list_price: 1 }, count: 1, finishes: [], missingLevels: [],
}));

describe("Families tab: a failed reload never leaves the old list on screen (NDI Design R1 F1)", () => {
  it("load succeeds with rows, then a second load rejects: rows empty, pager gone, error text shown, toast kept", { timeout: 20000 }, async () => {
    ports.list.mockResolvedValueOnce({ families: fam(250) });
    const Page = (Route as any).options.component as React.ComponentType;
    render(<Page />);
    fireEvent.mouseDown(screen.getByRole("tab", { name: "SKU Families" }), { button: 0, ctrlKey: false });
    expect(await screen.findAllByText(/Showing 1-100 of 250 families/)).toBeTruthy();
    expect(screen.queryByText(/Couldn't load families/)).toBeNull();

    ports.list.mockRejectedValueOnce(new Error("boom"));
    fireEvent.change(screen.getByPlaceholderText("Search families…"), { target: { value: "zzz" } });
    fireEvent.keyDown(screen.getByPlaceholderText("Search families…"), { key: "Enter" });

    expect(await screen.findByText("Couldn't load families. Click Reload to try again.")).toBeTruthy();
    expect(screen.queryByText(/Showing .* families/)).toBeNull();
    expect(screen.queryByText("FAM0000")).toBeNull();
    expect(ports.toastError).toHaveBeenCalledWith("boom");

    // a later successful load clears the error and shows rows again
    ports.list.mockResolvedValueOnce({ families: fam(150) });
    fireEvent.click(screen.getByRole("button", { name: /Reload/ }));
    await waitFor(() => expect(screen.queryByText(/Couldn't load families/)).toBeNull());
    expect((await screen.findAllByText(/Showing 1-100 of 150 families/)).length).toBeGreaterThan(0);
  });
});
