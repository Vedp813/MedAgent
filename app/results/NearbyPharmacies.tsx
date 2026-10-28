import PharmacyFinder, { type PharmacyResult } from "@/components/pharmacy/PharmacyFinder";
import Notice from "@/components/ui/Notice";
import { findPharmacies, geocodeZip } from "@/lib/services/PharmacyService";
import { createClient } from "@/lib/supabase/server";
import { currentTier, limitPharmacies, type Tier } from "@/lib/tiers";

const RADIUS_KM = 5;

async function load(zip: string, tier: Tier): Promise<PharmacyResult | "no-zip" | "unavailable"> {
  try {
    const origin = await geocodeZip(zip);
    if (!origin) return "no-zip";
    const all = await findPharmacies(origin, RADIUS_KM);
    const pharmacies = limitPharmacies(all, tier);
    return { origin, radiusKm: RADIUS_KM, pharmacies, ...(pharmacies.length < all.length && { totalFound: all.length }) };
  } catch {
    return "unavailable";
  }
}

// Pre-loads pharmacies for the ZIP from the check; the finder still lets the user search elsewhere.
export default async function NearbyPharmacies({ zip }: { zip?: string }) {
  const tier = await currentTier(await createClient());
  const result = zip ? await load(zip, tier) : undefined;
  if (typeof result === "object") return <PharmacyFinder initial={result} actionBar />;

  return (
    <div className="space-y-3">
      {result === "no-zip" && <Notice tone="warning">We couldn&apos;t find ZIP code {zip}.</Notice>}
      {result === "unavailable" && <Notice tone="danger">Map data is unavailable right now. Try searching again shortly.</Notice>}
      <PharmacyFinder actionBar />
    </div>
  );
}
