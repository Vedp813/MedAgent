import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import ChatDrawer, { AskButton } from "@/components/chat/ChatDrawer";
import ChatPanel from "@/components/chat/ChatPanel";
import { ChatProvider } from "@/components/chat/ChatProvider";
import { PharmacyRowsSkeleton } from "@/components/pharmacy/PharmacyRow";
import { ReasonsSkeleton } from "@/components/results/ReasonCard";
import { VerdictSkeleton } from "@/components/results/VerdictCard";
import { latestChat } from "@/lib/ai/chat";
import { createClient, getUser } from "@/lib/supabase/server";
import { tierOf } from "@/lib/tiers";
import { Reasons, Verdict } from "./Diagnosis";
import NearbyPharmacies from "./NearbyPharmacies";
import { checkHref, parseCheck } from "./params";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

export default async function Results({ searchParams }: PageProps<"/results">) {
  const parsed = parseCheck(await searchParams);
  if (!parsed.success) redirect("/?error=check");
  const check = parsed.data;

  // Results need an account. proxy.ts redirects first; this is the backstop. Either way the login gets the full
  // check as `next`, so the user comes back to these exact results.
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(checkHref("/results", check))}`);
  const chat = await latestChat(await createClient());

  return (
    <>
      <main className="container pt-(--space-md) pb-44 sm:pb-24 lg:pt-(--space-xl)">
        <header className="mb-(--space-xl)">
          <div className="flex items-center justify-between gap-(--space-md)">
            <Link href={checkHref("/", check)} className="inline-flex h-11 items-center gap-1.5 text-sm font-semibold text-brand-ink">
              <ArrowLeft size={16} aria-hidden /> Edit check
            </Link>
            <AskButton />
          </div>
          <h1 className="max-w-[24ch] text-(length:--text-display-s) text-ink">
            Why does <span className="capitalize">{check.drug}</span> cost <span className="num">{usd(check.quoted)}</span>?
          </h1>
        </header>

        {/* Answer first. Wide: verdict + reasons in a 420px column (it flows; an inner scroll hid the reasons) | map over the ranked list.
            Phones (the `contents` wrapper dissolves): verdict → pharmacies → reasons, in one column.
            Each part streams in on its own: verdict, then reasons (same cached lookup), then pharmacies. */}
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[420px_1fr] lg:items-start lg:gap-8">
          <div className="contents lg:block lg:space-y-6">
            <div className="order-1">
              <Suspense key={JSON.stringify(check)} fallback={<VerdictSkeleton />}>
                <Verdict check={check} />
              </Suspense>
            </div>
            <div className="order-3">
              <Suspense key={JSON.stringify(check)} fallback={<ReasonsSkeleton />}>
                <Reasons check={check} />
              </Suspense>
            </div>
          </div>
          <section id="pharmacies" aria-labelledby="pharmacies-title" className="order-2 scroll-mt-24 space-y-3 lg:order-none">
            <h2 id="pharmacies-title" className="font-display text-2xl font-bold text-ink">
              {check.zip ? `Pharmacies near ${check.zip}` : "Pharmacies near you"}
            </h2>
            <Suspense key={check.zip} fallback={<PharmacyRowsSkeleton />}>
              <NearbyPharmacies zip={check.zip} />
            </Suspense>
          </section>
        </div>
      </main>

      <ChatDrawer>
        <ChatProvider check={check} userId={user.id} tier={tierOf(user)} initial={chat}>
          <ChatPanel fill suggestions={["Why was I charged this much?", "Is there a cheaper option?", "What should I ask the pharmacist?"]} />
        </ChatProvider>
      </ChatDrawer>
    </>
  );
}
