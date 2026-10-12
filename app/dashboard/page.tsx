import Link from "next/link";
import { redirect } from "next/navigation";
import { signout } from "@/app/login/actions";
import ChatPanel from "@/components/chat/ChatPanel";
import PharmacyFinder from "@/components/pharmacy/PharmacyFinder";
import DrugSearch from "@/components/search/DrugSearch";
import EOBUpload from "@/components/search/EOBUpload";
import Notice from "@/components/ui/Notice";
import { createClient } from "@/lib/supabase/server";
import { PLUS_FEATURES, tierOf } from "@/lib/tiers";
import { deleteAccount, joinWaitlist } from "./actions";

const card = "space-y-3 rounded-xl border-[0.5px] border-gray-300 bg-white p-4";

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser(); // fresh plan + waitlist status, not a possibly stale JWT
  const user = data.user;
  if (!user) redirect("/login");
  const tier = tierOf(user);
  const { message, error } = await searchParams;

  return (
    <main className="mx-auto w-full max-w-3xl space-y-8 px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-medium">MedAgent</h1>
          <p className="truncate text-sm text-gray-600">{user.email}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/" className="flex h-11 items-center rounded-lg bg-teal px-4 text-sm font-medium text-white">
            New check
          </Link>
          <form action={signout}>
            <button className="h-11 rounded-lg border-[0.5px] border-gray-300 bg-white px-4 text-sm">Sign out</button>
          </form>
        </div>
      </header>

      {typeof message === "string" && <Notice tone="success">{message}</Notice>}
      {typeof error === "string" && <Notice tone="danger">{error}</Notice>}

      <section className="space-y-3">
        <h2 className="font-medium">Check a drug price</h2>
        <DrugSearch />
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Pharmacies near you</h2>
        <PharmacyFinder />
      </section>

      <ChatPanel suggestions={["What is my deductible?", "How much is generic Lipitor?", "What is prior authorization?", "Pharmacies near 90007"]} />

      <section id="plan" className={card}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-medium">Your MedAgent plan</h2>
          <span className={`rounded-full px-3 py-0.5 text-sm ${tier === "plus" ? "bg-success-bg text-success" : "bg-gray-100 text-gray-700"}`}>
            {tier === "plus" ? "Plus" : "Free"}
          </span>
        </div>
        {tier === "plus" ? (
          <p className="text-sm text-gray-600">You have MedAgent Plus: your EOB, your deductible in every check, and every nearby pharmacy.</p>
        ) : (
          <>
            <p className="text-sm text-gray-600">MedAgent Plus adds:</p>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {PLUS_FEATURES.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            {user.user_metadata?.plus_waitlist_at ? (
              <Notice tone="success">You&apos;re on the Plus waitlist. We&apos;ll let you know when it opens.</Notice>
            ) : (
              <form action={joinWaitlist}>
                <button className="h-11 w-full rounded-lg bg-teal px-4 font-medium text-white sm:w-auto">Join the Plus waitlist</button>
              </form>
            )}
            <p className="text-xs text-gray-500">Planned price: 15% of what MedAgent saves you, capped at $50 a year. No payments are taken yet.</p>
          </>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Your plan details (from your EOB)</h2>
        {tier === "plus" ? (
          <EOBUpload userId={user.id} />
        ) : (
          <div className="rounded-xl border-[0.5px] border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-600">
            EOB upload is part of <a href="#plan" className="underline">MedAgent Plus</a>.
          </div>
        )}
      </section>

      <section id="account" className={card}>
        <h2 className="font-medium">Your data</h2>
        <p className="text-sm text-gray-600">
          EOB PDFs are deleted as soon as we&apos;ve read them; only the plan numbers are kept. You can download or delete everything.
        </p>
        <a href="/api/account/export" className="flex h-11 w-fit items-center rounded-lg border-[0.5px] border-gray-300 px-4 text-sm">
          Download my data
        </a>
        <form action={deleteAccount} className="flex flex-col gap-2 border-t-[0.5px] border-gray-200 pt-3 sm:flex-row">
          <label className="flex-1">
            <span className="sr-only">Type DELETE to confirm</span>
            <input
              name="confirm"
              placeholder="Type DELETE to delete your account"
              autoComplete="off"
              className="h-11 w-full rounded-lg border-[0.5px] border-gray-300 px-3 text-base outline-none focus:border-teal"
            />
          </label>
          <button className="h-11 rounded-lg bg-danger-bg px-4 text-sm font-medium text-danger">Delete account and data</button>
        </form>
      </section>
    </main>
  );
}
