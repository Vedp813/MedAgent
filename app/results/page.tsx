import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import ChatPanel from "@/components/chat/ChatPanel";
import { ChatProvider } from "@/components/chat/ChatProvider";
import Navbar from "@/components/nav/Navbar";
import { LoadingCard } from "@/components/ui/Spinner";
import { latestChat } from "@/lib/ai/chat";
import { createClient, getUser } from "@/lib/supabase/server";
import { tierOf } from "@/lib/tiers";
import Diagnosis from "./Diagnosis";
import NearbyPharmacies from "./NearbyPharmacies";
import { checkHref, parseCheck } from "./params";
import ResultsTabs from "./ResultsTabs";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

export default async function Results({ searchParams }: PageProps<"/results">) {
  const user = await getUser();
  if (!user) redirect("/login?next=/results");
  const chat = await latestChat(await createClient());

  const parsed = parseCheck(await searchParams);
  if (!parsed.success) redirect("/?error=check");
  const check = parsed.data;

  return (
    <>
      <Navbar email={user.email ?? ""} />
      {/* Wide screens: exactly one screen tall (minus the navbar); the diagnosis and the right panel scroll on their own.
          Phones: diagnosis, then the tabs, in a normal scrolling page. */}
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 pt-6 pb-24 sm:px-6 lg:h-[calc(100dvh-4rem-1px)] lg:pb-6">
        <header className="min-w-0 shrink-0">
          <Link href={checkHref("/", check)} className="text-sm text-teal">
            ← Edit check
          </Link>
          <h1 className="text-xl font-medium sm:text-2xl">
            Why does <span className="capitalize">{check.drug}</span> cost {usd(check.quoted)}?
          </h1>
        </header>

        <div className="flex flex-col gap-6 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[400px_1fr]">
          <section className="lg:min-h-0 lg:overflow-y-auto lg:pr-1">
            <Suspense
              key={JSON.stringify(check)}
              fallback={
                <LoadingCard
                  label="Checking your price…"
                  hint="Looking up government drug prices and your plan. The first check can take ~10 seconds."
                  className="h-64"
                />
              }
            >
              <Diagnosis check={check} />
            </Suspense>
          </section>
          <section className="lg:min-h-0">
            <ResultsTabs
              pharmacyLabel={check.zip ? `Pharmacies near ${check.zip}` : "Pharmacies"}
              chat={
                <ChatProvider check={check} userId={user.id} tier={tierOf(user)} initial={chat}>
                  <ChatPanel fill suggestions={["Why was I charged this much?", "Is there a cheaper option?", "What should I ask the pharmacist?"]} />
                </ChatProvider>
              }
              pharmacies={
                <Suspense
                  key={check.zip}
                  fallback={<LoadingCard label="Finding pharmacies…" hint="Searching OpenStreetMap near your ZIP code." className="h-72 sm:h-96" />}
                >
                  <NearbyPharmacies zip={check.zip} />
                </Suspense>
              }
            />
          </section>
        </div>
      </main>
    </>
  );
}
