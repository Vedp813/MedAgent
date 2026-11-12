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
      <main className="container space-y-(--space-3xl) pt-(--space-2xl) pb-(--section-gap-s)">
        <PageTitle
          title="Your plan"
          lead={
            <>
              The first step of a check: your deductible and copays decide what you should pay. Add them once and every check
              uses them. {user ? "Saved to your account, encrypted." : "Kept only for this browser session, encrypted."}
            </>
          }
        />

        <section aria-labelledby="insurance-title" className="grid gap-(--space-lg) border-t border-line pt-(--space-xl) lg:grid-cols-12 lg:gap-x-(--gap-columns)">
          <div className="space-y-(--space-xs) lg:col-span-4">
            <h2 id="insurance-title" className="text-(length:--text-title) text-ink">Your insurance</h2>
            <p className="text-muted">From your insurance card: the plan, its deductible and your copays.</p>
          </div>
          <div className="lg:col-span-8">
            <PlanSetup initial={card} next={safeNext(next, "/#check")} />
          </div>
        </section>

        {card?.planType !== "none" && (
          <section aria-labelledby="eobs-title" className="grid gap-(--space-lg) border-t border-line pt-(--space-xl) lg:grid-cols-12 lg:gap-x-(--gap-columns)">
            <div className="space-y-(--space-xs) lg:col-span-4">
              <h2 id="eobs-title" className="text-(length:--text-title) text-ink">Your EOBs</h2>
              <p className="text-muted">
                An Explanation of Benefits shows how much of your deductible you&apos;ve used this year. Each one is saved on its own; the newest is used.
              </p>
            </div>
            <div className="lg:col-span-8">
              <EobSection eobs={eobs} signedIn={user} />
            </div>
          </section>
        )}
      </main>
    </>
  );
}
