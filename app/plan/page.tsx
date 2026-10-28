import EobSection from "@/components/plan/EobSection";
import PlanSetup from "@/components/plan/PlanSetup";
import PageTitle from "@/components/ui/PageTitle";
import { getCard, listEobs } from "@/lib/plan/store";
import { safeNext } from "@/lib/safeNext";
import { getSessionEmail } from "@/lib/supabase/server";

// Step 1: your plan — the insurance (card) and your EOBs, saved separately. Works without an account (encrypted
// session cookies); signed in, both are saved to the account, encrypted.
export default async function PlanPage({ searchParams }: PageProps<"/plan">) {
  const [email, card, eobs, { next }] = await Promise.all([getSessionEmail(), getCard(), listEobs(), searchParams]);
  const user = email !== undefined;

  return (
    <>
      <main className="mx-auto w-full max-w-3xl space-y-12 px-4 pt-8 pb-28 sm:px-6 sm:pt-14">
        <PageTitle
          title="Your plan"
          lead={
            <>
              The first step of a check: your deductible and copays decide what you should pay. Add them once and every check
              uses them. {user ? "Saved to your account, encrypted." : "Kept only for this browser session, encrypted."}
            </>
          }
        />

        <section className="space-y-3">
          <div>
            <h2 className="font-display text-[28px] leading-8 font-extrabold tracking-[-0.025em] text-ink">Your insurance</h2>
            <p className="text-[15px] text-muted">From your insurance card: the plan, its deductible and your copays.</p>
          </div>
          <PlanSetup initial={card} next={safeNext(next, "/#check")} />
        </section>

        {card?.planType !== "none" && (
          <section className="space-y-3">
            <div>
              <h2 className="font-display text-[28px] leading-8 font-extrabold tracking-[-0.025em] text-ink">Your EOBs</h2>
              <p className="text-[15px] text-muted">
                An Explanation of Benefits shows how much of your deductible you&apos;ve used this year. Each one is saved on its own; the newest is used.
              </p>
            </div>
            <EobSection eobs={eobs} signedIn={user} />
          </section>
        )}
      </main>
    </>
  );
}
