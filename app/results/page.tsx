import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import ChatPanel from "@/components/chat/ChatPanel";
import { createClient } from "@/lib/supabase/server";
import Diagnosis from "./Diagnosis";
import NearbyPharmacies from "./NearbyPharmacies";
import { checkHref, parseCheck } from "./params";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const Skeleton = ({ className }: { className: string }) => <div className={`animate-pulse rounded-xl bg-gray-100 ${className}`} />;

export default async function Results({ searchParams }: PageProps<"/results">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login?next=/results");

  const parsed = parseCheck(await searchParams);
  if (!parsed.success) redirect("/?error=check");
  const check = parsed.data;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={checkHref("/", check)} className="text-sm text-teal">
            ← Edit check
          </Link>
          <h1 className="text-xl font-medium sm:text-2xl">
            Why does <span className="capitalize">{check.drug}</span> cost {usd(check.quoted)}?
          </h1>
        </div>
        <Link href="/dashboard" className="flex h-11 shrink-0 items-center rounded-lg border-[0.5px] border-gray-300 bg-white px-4 text-sm">
          Dashboard
        </Link>
      </header>

      {/* Mobile: diagnosis first. Wide: pharmacies (list | map) on the left, diagnosis panel (340px) on the right. */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1fr_340px]">
        <section className="space-y-6 lg:order-2">
          <Suspense key={JSON.stringify(check)} fallback={<Skeleton className="h-64" />}>
            <Diagnosis check={check} />
          </Suspense>
          <ChatPanel
            check={check}
            suggestions={["Why was I charged this much?", "Is there a cheaper option?", "What should I ask the pharmacist?"]}
          />
        </section>
        <section className="space-y-3 lg:order-1">
          <h2 className="font-medium">{check.zip ? `Pharmacies near ${check.zip}` : "Pharmacies near you"}</h2>
          <Suspense key={check.zip} fallback={<Skeleton className="h-72 sm:h-96" />}>
            <NearbyPharmacies zip={check.zip} />
          </Suspense>
        </section>
      </div>
    </main>
  );
}
