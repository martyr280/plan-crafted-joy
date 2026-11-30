import { beforeEach, describe, expect, it, vi } from "vitest";

const ports = vi.hoisted(() => ({ api: vi.fn(), upsert: vi.fn(), rpc: vi.fn() }));
vi.mock("../../samsara/hos.server", () => ({
  samsaraApi: ports.api, samsaraPaged: vi.fn(), SamsaraNotFoundError: class extends Error {},
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { rpc: ports.rpc, from: () => ({ upsert: ports.upsert }) },
}));
vi.mock("@/lib/branch-guard", () => ({ denyLegacyBranchAccess: {} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate: (input: unknown) => unknown = (input) => input;
    const chain = {
      middleware: () => chain,
      inputValidator: (fn: (input: unknown) => unknown) => { validate = fn; return chain; },
      handler: (fn: (input: { data: unknown; context: { userId: string } }) => unknown) =>
        async (input: { data: unknown }) => fn({ data: validate(input.data), context: { userId: "mock-admin" } }),
    };
    return chain;
  },
}));

import { createAddress } from "../../samsara/routes.server";
import { resolveAddress } from "../../dispatch.functions";

beforeEach(() => {
  ports.api.mockReset().mockResolvedValue({ data: { id: "mock-address" } });
  ports.upsert.mockReset().mockResolvedValue({ error: null });
  ports.rpc.mockReset().mockResolvedValue({ data: true });
});

const address = { name: "Test ship-to", formattedAddress: "123 Test St, Test City, AL 35000" };

describe("createAddress required circle geofence (mocked transport)", () => {
  it("without coordinates sends radiusMeters only, defaulting to 150", async () => {
    await createAddress(address);
    expect(ports.api).toHaveBeenCalledWith("/addresses", {
      method: "POST", body: { ...address, addressTypes: ["customer"], geofence: { circle: { radiusMeters: 150 } } },
    });
  });
  it("with both finite coordinates sends radius, latitude and longitude", async () => {
    await createAddress({ ...address, latitude: 33.5, longitude: -86.8, radiusMeters: 150.6 });
    expect(ports.api.mock.calls[0]?.[1]?.body.geofence.circle).toEqual({ radiusMeters: 151, latitude: 33.5, longitude: -86.8 });
  });
  it.each([{ latitude: 33.5 }, { longitude: -86.8 }])("with only one coordinate sends radius only: %j", async (coords) => {
    await createAddress({ ...address, ...coords });
    expect(ports.api.mock.calls[0]?.[1]?.body.geofence.circle).toEqual({ radiusMeters: 150 });
  });
  it.each([{ latitude: NaN, longitude: -86.8 }, { latitude: 33.5, longitude: Infinity }])("never sends nonfinite coordinates: %j", async (coords) => {
    await createAddress({ ...address, ...coords });
    expect(ports.api.mock.calls[0]?.[1]?.body.geofence.circle).toEqual({ radiusMeters: 150 });
  });
  it("enforces the radius floor of 30", async () => {
    await createAddress({ ...address, radiusMeters: 1 });
    expect(ports.api.mock.calls[0]?.[1]?.body.geofence.circle).toEqual({ radiusMeters: 30 });
  });
  it("keeps zero coordinates when both are finite", async () => {
    await createAddress({ ...address, latitude: 0, longitude: 0 });
    expect(ports.api.mock.calls[0]?.[1]?.body.geofence.circle).toEqual({ radiusMeters: 150, latitude: 0, longitude: 0 });
  });
});

describe("resolveAddress create (mocked transport and persistence)", () => {
  const data = { action: "create" as const, p21ShipToId: "mock-ship-to", raw: { addr1: "123 Test St" } };
  it("allows blank coordinates and records created_geocoded", async () => {
    expect(await resolveAddress({ data })).toEqual({ ok: true, samsaraAddressId: "mock-address" });
    expect(ports.api.mock.calls[0]?.[1]?.body.geofence.circle).toEqual({ radiusMeters: 150 });
    expect(ports.upsert.mock.calls[0]?.[0]?.match_method).toBe("created_geocoded");
  });
  it("passes paired coordinates and records created", async () => {
    expect(await resolveAddress({ data: { ...data, latitude: 33.5, longitude: -86.8 } })).toEqual({ ok: true, samsaraAddressId: "mock-address" });
    expect(ports.api.mock.calls[0]?.[1]?.body.geofence.circle).toEqual({ radiusMeters: 150, latitude: 33.5, longitude: -86.8 });
    expect(ports.upsert.mock.calls[0]?.[0]?.match_method).toBe("created");
  });
  it.each([{ latitude: 33.5 }, { longitude: -86.8 }])("rejects one coordinate without any create or persistence call: %j", async (coords) => {
    expect(await resolveAddress({ data: { ...data, ...coords } })).toEqual({ ok: false, error: "Enter both latitude and longitude, or leave both blank" });
    expect(ports.api).not.toHaveBeenCalled();
    expect(ports.upsert).not.toHaveBeenCalled();
  });
  it("keeps the formatted-address requirement", async () => {
    expect(await resolveAddress({ data: { ...data, raw: {} } })).toEqual({ ok: false, error: "Address text is required to create a Samsara address" });
    expect(ports.api).not.toHaveBeenCalled();
    expect(ports.upsert).not.toHaveBeenCalled();
  });
});