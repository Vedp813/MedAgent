import "server-only";
import { cached } from "@/lib/supabase/admin";

// Nearby pharmacies from OpenStreetMap (Overpass) and ZIP → location (Nominatim). Free, no keys.
// Both services ask for an identifying User-Agent and light use — everything here is cached.

// overpass-api.de answers in ~2s but is sometimes briefly busy (504), so retry it.
// Public mirrors were tested 2026-10-04 and took minutes or failed — not worth trying.
const OVERPASS = "https://overpass-api.de/api/interpreter";
const ATTEMPTS = 3;
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "MedAgent/0.1 (development)"; // TODO before launch: add a public site URL or contact address
const DAY = 86_400_000;

export type Pharmacy = {
  id: string; // OSM "node/123"
  name: string;
  lat: number;
  lng: number;
  distanceKm: number;
  address: string | null;
  phone: string | null;
  openingHours: string | null; // raw OSM syntax, e.g. "Mo-Fr 08:00-21:00"
  driveThrough: boolean;
};

type OsmElement = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };
type Point = { lat: number; lng: number };

export function haversineKm(a: Point, b: Point): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function toPharmacy(el: OsmElement, origin: Point): Pharmacy | null {
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  const t = el.tags ?? {};
  if (lat === undefined || lng === undefined) return null;

  const street = [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" ");
  const address = [street, t["addr:city"], [t["addr:state"], t["addr:postcode"]].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return {
    id: `${el.type}/${el.id}`,
    name: t.name ?? t.brand ?? "Pharmacy",
    lat,
    lng,
    distanceKm: Math.round(haversineKm(origin, { lat, lng }) * 100) / 100,
    address: street ? address : null, // a city alone isn't a usable address
    phone: t.phone ?? t["contact:phone"] ?? null,
    openingHours: t.opening_hours ?? null,
    driveThrough: t.drive_through === "yes",
  };
}

async function overpass(query: string): Promise<OsmElement[]> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 1500 * attempt));
    try {
      const res = await fetch(OVERPASS, {
        method: "POST",
        headers: { "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(12_000),
      });
      if (res.ok) return (await res.json()).elements;
    } catch {
      // timeout or network error → retry
    }
  }
  throw new Error("Overpass unavailable");
}

// Privacy + cache hits: Overpass only ever sees a ~1 km grid cell, never the user's exact location.
// We search a slightly larger radius around the cell, then filter by exact distance here.
export async function findPharmacies(origin: Point, radiusKm = 5): Promise<Pharmacy[]> {
  const cell = { lat: Math.round(origin.lat * 100) / 100, lng: Math.round(origin.lng * 100) / 100 };
  const searchM = Math.round((radiusKm + 1) * 1000);
  const elements = await cached(`osm-pharmacies:${cell.lat},${cell.lng}:${searchM}`, DAY, () =>
    overpass(
      `[out:json][timeout:25];(nwr["amenity"="pharmacy"](around:${searchM},${cell.lat},${cell.lng});` +
        `nwr["healthcare"="pharmacy"](around:${searchM},${cell.lat},${cell.lng}););out center tags 100;`,
    ),
  );

  const unique = new Map(elements.map((el) => [`${el.type}/${el.id}`, el])); // the two tag queries overlap
  return [...unique.values()]
    .map((el) => toPharmacy(el, origin))
    .filter((p): p is Pharmacy => p !== null && p.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

export async function geocodeZip(zip: string): Promise<Point | null> {
  return cached(`zip:${zip}`, 30 * DAY, async () => {
    const params = new URLSearchParams({ postalcode: zip, countrycodes: "us", format: "jsonv2", limit: "1" });
    const res = await fetch(`${NOMINATIM}?${params}`, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`Nominatim ${res.status}`);
    const [hit] = (await res.json()) as { lat: string; lon: string }[];
    return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null;
  });
}
