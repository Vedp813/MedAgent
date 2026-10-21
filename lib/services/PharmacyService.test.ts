import { afterEach, describe, expect, it, vi } from "vitest";
import { findPharmacies, geocodeZip, haversineKm, toPharmacy } from "./PharmacyService";

vi.mock("@/lib/supabase/admin", () => ({ cached: (_key: string, _ms: number, load: () => unknown) => load() }));

const usc = { lat: 34.0224, lng: -118.2851 };

describe("haversineKm", () => {
  it("measures real distances (USC → LAX ≈ 15 km)", () => {
    expect(haversineKm(usc, { lat: 33.9416, lng: -118.4085 })).toBeCloseTo(14.6, 0);
  });

  it("is 0 for the same point", () => {
    expect(haversineKm(usc, usc)).toBe(0);
  });
});

describe("toPharmacy", () => {
  it("maps a full OSM node", () => {
    const p = toPharmacy(
      {
        type: "node",
        id: 1,
        lat: 34.0643,
        lon: -118.2851,
        tags: {
          name: "Walgreens",
          "addr:housenumber": "3201",
          "addr:street": "West 6th Street",
          "addr:city": "Los Angeles",
          "addr:state": "CA",
          "addr:postcode": "90020",
          opening_hours: "24/7",
          phone: "+1 213 555 0100",
          drive_through: "yes",
        },
      },
      usc,
    );
    expect(p).toEqual({
      id: "node/1",
      name: "Walgreens",
      lat: 34.0643,
      lng: -118.2851,
      distanceKm: 4.66,
      address: "3201 West 6th Street, Los Angeles, CA 90020",
      phone: "+1 213 555 0100",
      openingHours: "24/7",
      driveThrough: true,
    });
  });

  it("uses the building center for ways and falls back to brand / 'Pharmacy' for the name", () => {
    expect(toPharmacy({ type: "way", id: 2, center: { lat: 34.03, lon: -118.28 }, tags: { brand: "CVS Pharmacy" } }, usc)).toMatchObject({
      id: "way/2",
      name: "CVS Pharmacy",
      address: null,
    });
    expect(toPharmacy({ type: "node", id: 3, lat: 34, lon: -118 }, usc)?.name).toBe("Pharmacy");
  });

  it("drops a city-only address and elements without coordinates", () => {
    expect(toPharmacy({ type: "node", id: 4, lat: 34, lon: -118, tags: { "addr:city": "Los Angeles" } }, usc)?.address).toBeNull();
    expect(toPharmacy({ type: "relation", id: 5, tags: { name: "X" } }, usc)).toBeNull();
  });
});

describe("findPharmacies sources", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads Nominatim places without touching Overpass", async () => {
    const fetch = vi.fn(async (url: string) => {
      if (url.includes("overpass")) throw new Error("Overpass should not be called");
      return Response.json([
        {
          osm_type: "node",
          osm_id: 7,
          lat: "34.0230",
          lon: "-118.2850",
          name: "CVS Pharmacy",
          extratags: { opening_hours: "24/7", phone: "+1 213 555 0100" },
          address: { house_number: "2700", road: "South Figueroa Street", city: "Los Angeles", state: "California", postcode: "90007" },
        },
      ]);
    });
    vi.stubGlobal("fetch", fetch);

    const [p] = await findPharmacies(usc, 5);
    expect(p).toMatchObject({
      id: "node/7",
      name: "CVS Pharmacy",
      address: "2700 South Figueroa Street, Los Angeles, California 90007",
      phone: "+1 213 555 0100",
      openingHours: "24/7",
    });
    expect(p.distanceKm).toBeLessThan(0.2);
  });

  it("falls back to Photon when Nominatim is blocked", async () => {
    vi.stubGlobal("fetch", async (url: string) =>
      url.includes("nominatim")
        ? new Response("blocked", { status: 429 })
        : Response.json({
            features: [
              {
                geometry: { coordinates: [-118.2793, 34.0235] },
                properties: {
                  osm_type: "N",
                  osm_id: 5,
                  name: "CVS Pharmacy",
                  housenumber: "3010",
                  street: "South Figueroa Street",
                  city: "Los Angeles",
                  state: "California",
                  postcode: "90007",
                },
              },
            ],
          }),
    );
    const [p] = await findPharmacies(usc, 5);
    expect(p).toMatchObject({
      id: "node/5",
      name: "CVS Pharmacy",
      address: "3010 South Figueroa Street, Los Angeles, California 90007",
      phone: null,
    });
  });

  it("falls back to Overpass (both servers at once) when Nominatim and Photon fail", async () => {
    const fetch = vi.fn(async (url: string) =>
      url.includes("nominatim") || url.includes("photon")
        ? new Response("down", { status: 503 })
        : Response.json({ elements: [{ type: "node", id: 9, lat: 34.023, lon: -118.285, tags: { name: "Walgreens" } }] }),
    );
    vi.stubGlobal("fetch", fetch);

    const [p] = await findPharmacies(usc, 5);
    expect(p).toMatchObject({ id: "node/9", name: "Walgreens" });
    expect(fetch.mock.calls.filter(([u]) => String(u).includes("overpass")).length).toBeGreaterThanOrEqual(1);
  });
});

describe("geocodeZip", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses Zippopotam, returns null for an unknown ZIP, and falls back to Nominatim when it is down", async () => {
    vi.stubGlobal("fetch", async (url: string) =>
      url.endsWith("/60601")
        ? Response.json({ places: [{ latitude: "41.8858", longitude: "-87.6181" }] })
        : new Response("{}", { status: 404 }),
    );
    expect(await geocodeZip("60601")).toEqual({ lat: 41.8858, lng: -87.6181 });
    expect(await geocodeZip("99999")).toBeNull();

    vi.stubGlobal("fetch", async (url: string) =>
      url.includes("zippopotam") ? new Response("down", { status: 503 }) : Response.json([{ lat: "34.0294", lon: "-118.2871" }]),
    );
    expect(await geocodeZip("90007")).toEqual({ lat: 34.0294, lng: -118.2871 });
  });
});
