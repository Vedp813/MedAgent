import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signout } from "@/app/login/actions";
import DrugSearch from "@/components/search/DrugSearch";
import EOBUpload from "@/components/search/EOBUpload";
import PharmacyFinder from "@/components/pharmacy/PharmacyFinder";

export default async function Dashboard() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  return (
    <main className="mx-auto w-full max-w-3xl space-y-8 px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-medium">MedAgent</h1>
          <p className="truncate text-sm text-gray-600">{data.claims.email}</p>
        </div>
        <form action={signout}>
          <button className="h-11 rounded-lg border-[0.5px] border-gray-300 bg-white px-4 text-sm">Sign out</button>
        </form>
      </header>

      <section className="space-y-3">
        <h2 className="font-medium">Check a drug price</h2>
        <DrugSearch />
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Pharmacies near you</h2>
        <PharmacyFinder />
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Your plan (from your EOB)</h2>
        <EOBUpload userId={data.claims.sub} />
      </section>
    </main>
  );
}
