import PharmacyFinder from "@/components/pharmacy/PharmacyFinder";
import PageTitle from "@/components/ui/PageTitle";
import { getSessionEmail } from "@/lib/supabase/server";

// Visible to everyone; searching needs login. ?zip= / ?locate=1 = the search to run on arrival, so a search made
// before logging in comes back with the user (PharmacyFinder sends it as `next`).
export default async function Pharmacies({ searchParams }: PageProps<"/pharmacies">) {
  const [email, { zip, locate }] = await Promise.all([getSessionEmail(), searchParams]);
  const user = email !== undefined;

  return (
    <>
      <main className="container space-y-(--space-2xl) pt-(--space-2xl) pb-(--section-gap-s)">
        <PageTitle title="Pharmacies near you" lead="Use your location or a ZIP code. Nearest first, with directions and opening hours where we have them." />
        <PharmacyFinder
          signedIn={user}
          start={user ? { zip: typeof zip === "string" && /^\d{5}$/.test(zip) ? zip : undefined, locate: locate === "1" } : undefined}
        />
      </main>
    </>
  );
}
