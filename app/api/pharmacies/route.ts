import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { findPharmacies, geocodeZip } from "@/lib/services/PharmacyService";
import { limitPharmacies, tierOf } from "@/lib/tiers";

const Query = z.union([
  z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180), radiusKm: z.coerce.number().min(1).max(25).default(5) }),
  z.object({ zip: z.string().regex(/^\d{5}$/), radiusKm: z.coerce.number().min(1).max(25).default(5) }),
]);

// GET /api/pharmacies?lat=..&lng=..  or  ?zip=90007   (optional &radiusKm=5)
// Public (2026-10-21): pharmacy search works logged out. It holds no user data, and results are cached per ~1 km
// cell, so the free map services see little traffic. ponytail: no per-IP limit; add one if it's abused.
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();

  const query = Query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) return NextResponse.json({ error: "Share your location or enter a 5-digit ZIP code" }, { status: 400 });

  try {
    const origin = "zip" in query.data ? await geocodeZip(query.data.zip) : query.data;
    if (!origin) return NextResponse.json({ error: "We couldn't find that ZIP code" }, { status: 404 });

    const all = await findPharmacies(origin, query.data.radiusKm);
    const pharmacies = limitPharmacies(all, tierOf(data.user)); // Free: 3 nearest (Tier 1), Plus: all
    return NextResponse.json({
      origin: { lat: origin.lat, lng: origin.lng },
      radiusKm: query.data.radiusKm,
      pharmacies,
      ...(pharmacies.length < all.length && { totalFound: all.length }),
    });
  } catch (e) {
    console.error("pharmacy search failed", e);
    return NextResponse.json({ error: "Map data is unavailable right now. Try again shortly." }, { status: 502 });
  }
}
