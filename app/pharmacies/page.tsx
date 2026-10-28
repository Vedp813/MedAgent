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
      <main className="mx-auto w-full max-w-5xl space-y-8 px-4 pt-8 pb-24 sm:px-6 sm:pt-14 sm:pb-10">
        <PageTitle title="Pharmacies near you" lead="Use your location or a ZIP code. Nearest first, with directions and opening hours where we have them." />
        <PharmacyFinder
          signedIn={user}
          start={user ? { zip: typeof zip === "string" && /^\d{5}$/.test(zip) ? zip : undefined, locate: locate === "1" } : undefined}
        />
      </main>
    </>
  );
}
