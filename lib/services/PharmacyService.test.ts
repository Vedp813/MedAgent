import { describe, expect, it } from "vitest";
import { haversineKm, toPharmacy } from "./PharmacyService";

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
