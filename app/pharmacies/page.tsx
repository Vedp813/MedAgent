import Navbar from "@/components/nav/Navbar";
import PharmacyFinder from "@/components/pharmacy/PharmacyFinder";
import { getUser } from "@/lib/supabase/server";

// Public: anyone can search pharmacies. The chat (Ask) can show the same map in a reply.
export default async function Pharmacies() {
  const user = await getUser();
  return (
    <>
      <Navbar email={user ? (user.email ?? "") : undefined} />
      <main className="mx-auto w-full max-w-5xl space-y-3 px-4 pt-6 pb-24 sm:px-6 sm:pb-10">
        <h1 className="text-xl font-medium">Pharmacies near you</h1>
        <PharmacyFinder />
      </main>
    </>
  );
}
