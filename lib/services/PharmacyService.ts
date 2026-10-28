import "server-only";
import { cached } from "@/lib/supabase/admin";

// Nearby pharmacies and ZIP → location, both from OpenStreetMap. Free, no keys.
// Both services ask for an identifying User-Agent and light use — everything here is cached.

// Pharmacies, first that works: Nominatim place search (~1–2s, but blocks busy IPs — Vercel's are shared) →
// Photon (komoot's OSM search, ~2.5s, no phone/hours) → Overpass. overpass-api.de timed out or 502'd on every
// request 2026-10-20/21 and mirrors come and go (kumi.systems / private.coffee: minutes or failures;
// maps.mail.ru: ~10s, sometimes 504), so we ask the main server and that mirror at once.
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"];
const OVERPASS_TIMEOUT = 10_000;
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "MedAgent/0.1 (+https://med-agent-21.vercel.app)"; // OSM usage policies ask for a site/contact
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

type OsmElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};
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
  const done = new AbortController(); // cancels the slower server once one has answered
  const signal = AbortSignal.any([done.signal, AbortSignal.timeout(OVERPASS_TIMEOUT)]);
  // Hard deadline too: in one live run a stalled connection ignored the abort signal and took 36s.
  const deadline = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Overpass timeout")), OVERPASS_TIMEOUT));
  try {
    return await Promise.race([
      deadline,
      Promise.any(
        OVERPASS.map(async (url) => {
          const res = await fetch(url, {
            method: "POST",
            headers: { "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ data: query }),
            signal,
          });
          if (!res.ok) throw new Error(`Overpass ${res.status}`);
          return (await res.json()).elements as OsmElement[];
        }),
      ),
    ]);
  } finally {
    done.abort();
  }
}

type NominatimPlace = {
  osm_type: string;
  osm_id: number;
  lat: string;
  lon: string;
  name: string;
  extratags?: Record<string, string> | null;
  address?: Record<string, string>;
};

// Primary: Nominatim's structured search for amenity=pharmacy inside a box, reshaped into Overpass elements.
// ponytail: Nominatim returns at most 40 places and not nearest-first, so a very dense city could miss a few
// close ones (upgrade: if 40 come back, search a smaller box). Policy is 1 request/second — results are cached per cell for a day.
// [west, south, east, north] around a point.
function box(center: Point, radiusM: number) {
  const dLat = radiusM / 111_320;
  const dLng = dLat / Math.cos((center.lat * Math.PI) / 180);
  return { w: center.lng - dLng, s: center.lat - dLat, e: center.lng + dLng, n: center.lat + dLat };
}

async function nominatimPharmacies(center: Point, radiusM: number): Promise<OsmElement[]> {
  const b = box(center, radiusM);
  const params = new URLSearchParams({
    amenity: "pharmacy",
    viewbox: [b.w, b.n, b.e, b.s].join(","),
    bounded: "1",
    countrycodes: "us",
    format: "jsonv2",
    limit: "40",
    extratags: "1",
    addressdetails: "1",
  });
  const res = await fetch(`${NOMINATIM}?${params}`, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  return ((await res.json()) as NominatimPlace[]).map((p) => {
    const a = p.address ?? {};
    const tags: Record<string, string | undefined> = {
      ...p.extratags,
      name: p.name || undefined,
      "addr:housenumber": a.house_number,
      "addr:street": a.road,
      "addr:city": a.city ?? a.town ?? a.village,
      "addr:state": a.state,
      "addr:postcode": a.postcode,
    };
    return {
      type: p.osm_type,
      id: p.osm_id,
      lat: Number(p.lat),
      lon: Number(p.lon),
      tags: Object.fromEntries(Object.entries(tags).filter((e): e is [string, string] => !!e[1])),
    };
  });
}

type PhotonFeature = { geometry: { coordinates: [number, number] }; properties: Record<string, string | number | undefined> };

// Second source: Photon (photon.komoot.io), OSM-based search, free with fair use. ponytail: no phone or opening
// hours, and up to 50 places per box (same density caveat as Nominatim).
async function photonPharmacies(center: Point, radiusM: number): Promise<OsmElement[]> {
  const b = box(center, radiusM);
  const params = new URLSearchParams({ q: "pharmacy", osm_tag: "amenity:pharmacy", bbox: [b.w, b.s, b.e, b.n].join(","), limit: "50" });
  const res = await fetch(`https://photon.komoot.io/api/?${params}`, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Photon ${res.status}`);
  const TYPES: Record<string, string> = { N: "node", W: "way", R: "relation" };
  return ((await res.json()) as { features: PhotonFeature[] }).features.map(({ geometry, properties: p }) => {
    const tags: Record<string, unknown> = {
      name: p.name,
      "addr:housenumber": p.housenumber,
      "addr:street": p.street,
      "addr:city": p.city,
      "addr:state": p.state,
      "addr:postcode": p.postcode,
    };
    return {
      type: TYPES[String(p.osm_type)] ?? "node",
      id: Number(p.osm_id),
      lat: geometry.coordinates[1],
      lon: geometry.coordinates[0],
      tags: Object.fromEntries(Object.entries(tags).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== "")),
    };
  });
}

// Privacy + cache hits: Overpass only ever sees a ~1 km grid cell, never the user's exact location.
// We search a slightly larger radius around the cell, then filter by exact distance here.
export async function findPharmacies(origin: Point, radiusKm = 5): Promise<Pharmacy[]> {
  const cell = { lat: Math.round(origin.lat * 100) / 100, lng: Math.round(origin.lng * 100) / 100 };
  const searchM = Math.round((radiusKm + 1) * 1000);
  const elements = await cached(`osm-pharmacies:${cell.lat},${cell.lng}:${searchM}`, DAY, () =>
    nominatimPharmacies(cell, searchM)
      .catch((e) => {
        console.warn("pharmacies: Nominatim unavailable, trying Photon", e);
        return photonPharmacies(cell, searchM);
      })
      .catch((e) => {
        console.warn("pharmacies: Photon unavailable, trying Overpass", e);
        return overpass(
          `[out:json][timeout:25];(nwr["amenity"="pharmacy"](around:${searchM},${cell.lat},${cell.lng});` +
            `nwr["healthcare"="pharmacy"](around:${searchM},${cell.lat},${cell.lng}););out center tags 100;`,
        );
      }),
  );

  const unique = new Map(elements.map((el) => [`${el.type}/${el.id}`, el])); // the two tag queries overlap
  return [...unique.values()]
    .map((el) => toPharmacy(el, origin))
    .filter((p): p is Pharmacy => p !== null && p.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

// ZIP → location: Zippopotam.us (free, no key, ~0.2s, US ZIP centroids). Nominatim was the only source until
// 2026-10-21, but its US postcodes are approximate — 60601 (downtown Chicago) came back ~15 km west in Riverside.
// Nominatim stays as the backup. Cache key "zip2:" skips the wrong locations cached under "zip:".
export async function geocodeZip(zip: string): Promise<Point | null> {
  return cached(`zip2:${zip}`, 30 * DAY, async () => {
    try {
      const res = await fetch(`https://api.zippopotam.us/us/${zip}`, { signal: AbortSignal.timeout(5_000) });
      if (res.status === 404) return null; // no such ZIP
      if (res.ok) {
        const [place] = ((await res.json()) as { places: { latitude: string; longitude: string }[] }).places;
        if (place) return { lat: Number(place.latitude), lng: Number(place.longitude) };
      }
    } catch {
      // down or slow → Nominatim
    }
    const params = new URLSearchParams({ postalcode: zip, countrycodes: "us", format: "jsonv2", limit: "1" });
    const res = await fetch(`${NOMINATIM}?${params}`, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`Nominatim ${res.status}`);
    const [hit] = (await res.json()) as { lat: string; lon: string }[];
    return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null;
  });
}
