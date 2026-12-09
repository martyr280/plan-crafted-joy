// @vitest-environment jsdom
// NB-7: while P21 submission is not connected, a pending order's Approve button is disabled,
// explains why, and cannot open the confirm dialog. Reject and Re-extract stay available.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";

const serverFn = vi.hoisted(() => ({ calls: 0 }));

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@tanstack/react-router", async () => {
  const R = await import("react");
  return {
    createFileRoute: () => (opts: any) => ({ options: opts }),
    // The router Vite plugin may code-split the route component into lazyRouteComponent.
    lazyRouteComponent: (imp: () => Promise<any>, name = "default") =>
      R.lazy(() => imp().then((m) => ({ default: m[name] }))),
  };
});
vi.mock("@tanstack/react-start", () => ({
  useServerFn: () => async () => { serverFn.calls++; throw new Error("server functions are never called in this test"); },
}));
vi.mock("@/lib/p21.functions", () => ({ submitOrderToP21: {} }));
vi.mock("@/lib/inbound-email.functions", () => ({ reExtractOrderLineItems: {}, resolveOrderLineSku: {} }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { id: "synthetic-admin" } }) }));
vi.mock("@/components/shared/SifXmlImporter", () => ({ SifXmlImporter: () => null }));
vi.mock("@/integrations/supabase/client", () => {
  const ORDER = {
    id: "11111111-1111-4111-8111-111111111111", status: "pending_review", customer_name: "Synthetic Co",
    po_number: "PO-1", created_at: "2026-12-01T00:00:00Z", ai_confidence: 0.95, ai_flags: [],
    line_items: [{ sku: "A-1", description: "Widget", qty: 1, unit_price: 2, line_total: 2 }], p21_order_id: null,
  };
  const chain = (): any => {
    const result = { data: [ORDER], error: null };
    const q: any = new Proxy(() => {}, {
      get: (_t, p) => (p === "then" ? (res: any, rej: any) => Promise.resolve(result).then(res, rej) : () => q),
      apply: () => q,
    });
    return q;
  };
  return { supabase: { from: () => chain() } };
});

import { Route } from "@/routes/_app.orders";

afterEach(() => { cleanup(); serverFn.calls = 0; });

describe("Order Intake with P21 submission not connected (rendered)", () => {
  it("Approve is disabled with a described-by note; the confirm dialog cannot open", { timeout: 20000 }, async () => {
    const Page = (Route as any).options.component as React.ComponentType;
    render(<React.Suspense fallback={null}><Page /></React.Suspense>);

    fireEvent.click(await screen.findByText("Synthetic Co", {}, { timeout: 10000 }));

    const approve = (await screen.findByRole("button", { name: /Approve & Submit to P21/ })) as HTMLButtonElement;
    expect(approve.disabled).toBe(true);
    const note = document.getElementById(approve.getAttribute("aria-describedby") ?? "");
    expect(note?.textContent).toBe(
      "P21 submission isn't connected yet, so orders can't be approved here. Reject and Re-extract still work.",
    );

    fireEvent.click(approve);
    expect(screen.queryByText("Submit this order to P21?")).toBeNull();
    expect(screen.queryByText(/creates a real order in P21/)).toBeNull();
    expect(serverFn.calls).toBe(0);

    expect((screen.getByRole("button", { name: /Re-extract line items/ }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole("button", { name: /^Reject$/ }) as HTMLButtonElement).disabled).toBe(false);
  });
});
