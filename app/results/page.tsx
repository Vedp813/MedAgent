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
  // Public page: anyone can run a check. Only the chat needs an account.
  const user = await getUser();
  const chat = user ? await latestChat(await createClient()) : null;

  const parsed = parseCheck(await searchParams);
  if (!parsed.success) redirect("/?error=check");
  const check = parsed.data;

  return (
    <>
      <Navbar email={user ? (user.email ?? "") : undefined} />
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
                user && chat ? (
                  <ChatProvider check={check} userId={user.id} tier={tierOf(user)} initial={chat}>
                    <ChatPanel fill suggestions={["Why was I charged this much?", "Is there a cheaper option?", "What should I ask the pharmacist?"]} />
                  </ChatProvider>
                ) : (
                  // Logged out: the login comes back to this exact URL, so the check (drug, price, strength, ZIP) stays.
                  <div className="flex h-full flex-col items-center justify-center gap-3 rounded-xl border-[0.5px] border-gray-300 bg-white p-6 text-center">
                    <p className="font-medium">Ask MedAgent about this price</p>
                    <p className="max-w-sm text-sm text-gray-600">
                      &quot;Why was I charged this much?&quot;, &quot;Is there a cheaper option?&quot; — log in to chat. You&apos;ll come right back
                      to this check.
                    </p>
                    <Link
                      href={`/login?next=${encodeURIComponent(checkHref("/results", check))}`}
                      className="flex h-11 items-center rounded-lg bg-teal px-5 font-medium text-white"
                    >
                      Log in to chat
                    </Link>
                  </div>
                )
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
