import Form from "next/form";
import Image from "next/image";
import HeroDemo from "@/components/home/HeroDemo";
import HowItWorks from "@/components/home/HowItWorks";
import ReasonSwitches from "@/components/home/ReasonSwitches";
import { ButtonLink } from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import SubmitButton from "@/components/ui/SubmitButton";
import { buttonClass, card } from "@/components/ui/styles";
import { CHAINS, PLAN_TYPE_LABEL, type Plan } from "@/core/plan";
import { getPlan } from "@/lib/plan/store";
import { getSessionEmail } from "@/lib/supabase/server";

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
function planSummary(plan: Plan | null): string {
  if (!plan) return "Not added: we can't see your deductible, so the answer will be less precise.";
  if (plan.planType === "none") return "No insurance: we'll look for the cheapest way to pay cash.";
  const type = plan.planType ? PLAN_TYPE_LABEL[plan.planType] : "Insurance";
  const left = plan.deductibleTotal !== null && plan.deductibleMet !== null ? `${money(Math.max(0, plan.deductibleTotal - plan.deductibleMet))} of deductible left` : "deductible not known";
  return `${type} · ${left}`;
}

export default async function Home({ searchParams }: PageProps<"/">) {
  const [prefill, plan, email] = await Promise.all([searchParams, getPlan(), getSessionEmail()]); // "Edit check" from /results sends the previous values back
  const value = (key: string) => (typeof prefill[key] === "string" ? prefill[key] : undefined);

  return (
    <main>
      {/* Hero, Stage posture: the promise on five columns, the corrected receipt (the live engine) on seven. */}
      <section aria-labelledby="hero-title" className="flex items-center pt-(--space-lg) pb-(--space-2xl) lg:min-h-[calc(100svh-4rem)] lg:py-(--space-2xl)">
        <div className="container grid items-center gap-(--space-lg) lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-(--space-2xl)">
          <div className="rise space-y-(--space-md) lg:space-y-(--space-lg)">
            <h1 id="hero-title" className="text-ink">Why $250, not $10?</h1>
            <p className="prose-serif lead text-ink">MedAgent reads your plan, then tells you what to pay and where.</p>
            <div className="flex flex-wrap items-center gap-x-(--space-lg) gap-y-(--space-sm) pt-(--space-xs)">
              <ButtonLink href="#check">Check my price</ButtonLink>
              <a href="/ask" className="press inline-flex h-11 items-center font-semibold text-brand-ink underline decoration-1 underline-offset-4">
                or ask a question
              </a>
            </div>
          </div>
          <div className="rise" style={{ "--i": 2 } as React.CSSProperties}>
            <HeroDemo />
          </div>
        </div>
      </section>

      {/* The check. GET form: works before JavaScript loads, and /results is a shareable URL. next/form prefetches
          /results/loading.tsx, so the button switches to the loading skeleton instantly. */}
      <section id="check" aria-labelledby="check-title" className="scroll-mt-20 bg-surface-2 py-(--section-gap-s)">
        <div data-reveal className="container grid gap-(--space-2xl) lg:grid-cols-12 lg:gap-x-(--gap-columns)">
          <div className="space-y-(--space-lg) lg:col-span-5">
            <h2 id="check-title" className="text-ink">
              Check your price
            </h2>
            <p className="prose-serif lead text-ink">
              Everything is on your receipt, your prescription label and your insurance card. Add your plan first and the answer
              knows your deductible.
            </p>
            <div className="space-y-(--space-sm) border-t border-line pt-(--space-lg)">
              <p className="font-semibold text-ink">Your plan</p>
              <p className="text-muted">{planSummary(plan)}</p>
              <ButtonLink href="/plan?next=/%23check" variant="secondary" size="sm">
                {plan ? "Edit plan" : "Add your plan"}
              </ButtonLink>
            </div>
          </div>

          <Form action="/results" className={`${card} space-y-(--space-lg) p-(--space-lg) sm:p-(--space-xl) lg:col-span-7`}>
            {value("error") && <Notice tone="danger">Please check the drug name and prices and try again.</Notice>}
            {value("message") && <Notice tone="success">{value("message")}</Notice>}

            <Field
              label="Prescription"
              name="drug"
              required
              minLength={2}
              maxLength={60}
              placeholder="e.g. Lipitor"
              autoCapitalize="none"
              helper="Brand or generic, as it's written on your label."
              defaultValue={value("drug")}
            />
            <Field
              label="Pharmacy"
              name="pharmacy"
              optional
              maxLength={60}
              list="pharmacy-chains"
              autoComplete="off"
              placeholder="e.g. CVS"
              helper="Where you filled it. Lets us check it against your plan's preferred pharmacy."
              defaultValue={value("pharmacy")}
            />
            <datalist id="pharmacy-chains">
              {CHAINS.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <div className="grid gap-(--space-lg) sm:grid-cols-2">
              <Field label="What you were charged" name="quoted" money required max={100000} placeholder="250.00" defaultValue={value("quoted")} />
              <Field
                label="Quantity"
                name="qty"
                type="number"
                inputMode="numeric"
                min={1}
                max={1000}
                helper="Tablets, capsules or mL."
                defaultValue={value("qty") ?? 30}
              />
              <Field
                label="Copay on your card"
                name="copay"
                money
                optional
                max={100000}
                placeholder="10.00"
                helper="Lets us say what you should pay."
                defaultValue={value("copay")}
              />
              <Field
                label="ZIP code"
                name="zip"
                optional
                inputMode="numeric"
                pattern="\d{5}"
                maxLength={5}
                autoComplete="postal-code"
                placeholder="90007"
                helper="For pharmacies nearby."
                defaultValue={value("zip")}
              />
            </div>

            <SubmitButton pendingText="Checking…" className={`${buttonClass("primary")} w-full`}>
              Check my price
            </SubmitButton>
            {email === undefined && <p className="text-center text-sm text-muted">Free. You&apos;ll be asked to log in to see your results.</p>}
          </Form>
        </div>
      </section>

      <section aria-labelledby="how-title" className="py-(--section-gap)">
        <div className="container">
          <div data-reveal className="grid gap-(--space-md) pb-(--space-2xl) lg:grid-cols-12 lg:gap-x-(--gap-columns)">
            <h2 id="how-title" className="text-ink lg:col-span-5">
              How it works
            </h2>
            <p className="prose-serif lead text-ink lg:col-span-6 lg:col-start-7 lg:self-end">
              Four steps, about a minute. The rules are fixed and written down, so the same numbers always give the same answer.
              No AI decides what you owe.
            </p>
          </div>
          <HowItWorks />
        </div>
      </section>

      {/* The launch video (made in the brag-output folders): a sample check, test data, every point made on screen so it works muted.
          preload="none" + poster: nothing downloads until someone presses play. Re-render it when the receipt changes. */}
      <section aria-labelledby="watch-title" className="pb-(--section-gap)">
        <div data-reveal className="container grid gap-(--space-xl) lg:grid-cols-12 lg:gap-x-(--gap-columns)">
          <div className="space-y-(--space-md) lg:col-span-4">
            <h2 id="watch-title" className="text-ink">
              See a check in 20 seconds
            </h2>
            <p className="prose-serif lead text-ink">A sample Medicare plan, from the bill at the counter to the pharmacy down the road.</p>
          </div>
          <figure data-slot="demo" data-kind="product" className="overflow-hidden rounded-card border border-line bg-surface lg:col-span-8">
            <video
              src="/home/demo.mp4"
              poster="/home/demo-poster.webp"
              width={1280}
              height={720}
              controls
              muted
              playsInline
              preload="none"
              aria-label="MedAgent in 20 seconds: a $250 charge corrected to about $102 as the deductible fills in, the eight rules it checks, and nearby pharmacies"
              className="block aspect-video h-auto w-full"
            />
          </figure>
        </div>
      </section>

      <section aria-labelledby="reasons-title" className="pb-(--section-gap-l)">
        <div className="container">
          <h2 id="reasons-title" className="pb-(--space-2xl) text-ink">
            What we check
          </h2>
          <ReasonSwitches />
          <p className="prose-serif mt-(--space-lg) max-w-[60ch] text-base leading-7 text-ink">
            Plus prior authorization, step therapy, specialty pricing and copay accumulators: eight rules in all, each marked
            Likely, Possible or Ruled out for your numbers.
          </p>
        </div>
      </section>

      {/* Real screenshots of the app (a sample check, test data). public/home/*.webp: re-shoot them when the results
          page changes. */}
      <section aria-labelledby="get-title" className="bg-surface-2 py-(--section-gap-s)">
        <div data-reveal className="container grid gap-(--space-2xl) lg:grid-cols-12 lg:gap-x-(--gap-columns)">
          <div className="space-y-(--space-lg) lg:col-span-4">
            <h2 id="get-title" className="text-ink">
              What you get back
            </h2>
            <p className="prose-serif lead text-ink">
              One answer with its source, the reason in your own numbers, the words to say at the counter, and the pharmacies
              around you.
            </p>
          </div>
          <div className="grid items-start gap-(--gap-columns) sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:col-span-8">
            <Shot name="answer" w={824} h={1398} alt="The answer for a sample Lipitor check: charged $250 at the counter; if the deductible is met, about $10, with what to do next" crop="aspect-[824/1398]" />
            <div className="grid gap-(--gap-columns)">
              <Shot name="map" w={1396} h={806} alt="Pharmacies near the sample ZIP code on a map, the nearest 0.6 miles away" crop="aspect-[1396/806]" />
              <Shot name="reason" w={824} h={444} alt="A reason card: brand instead of generic, marked Likely, with the words to say at the counter" crop="aspect-[824/444]" />
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="faq-title" className="py-(--section-gap)">
        <div className="container grid gap-(--space-xl) lg:grid-cols-12 lg:gap-x-(--gap-columns)">
          <h2 id="faq-title" className="text-ink lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
            Questions
          </h2>
          <div data-reveal className="divide-y divide-line border-y border-line lg:col-span-8">
            {FAQ.map(([q, a]) => (
              <details key={q} name="faq" className="group">
                <summary className="flex min-h-18 cursor-pointer list-none items-center justify-between gap-(--space-md) py-(--space-md) text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  {q}
                  <span aria-hidden className="relative h-4 w-4 shrink-0 text-muted">
                    <span className="absolute top-1/2 left-0 h-0.5 w-4 -translate-y-1/2 bg-current" />
                    <span className="absolute top-1/2 left-0 h-0.5 w-4 -translate-y-1/2 rotate-90 bg-current transition-transform duration-(--dur-short) ease-out group-open:rotate-0 motion-reduce:transition-none" />
                  </span>
                </summary>
                <div className="acc-panel">
                  <div>
                    <p className="prose-serif max-w-[60ch] pb-(--space-lg) text-base leading-7 text-ink">{a}</p>
                  </div>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* The close is the job: the check again, on the ink. */}
      <section aria-labelledby="close-title" className="bg-ink py-(--section-gap-s) text-page">
        <div data-reveal className="container flex flex-col items-start gap-(--space-xl)">
          <h2 id="close-title" className="max-w-[18ch] text-(length:--text-display-s) text-page">
            About a minute. Have your receipt and insurance card handy.
          </h2>
          <ButtonLink href="#check" className="shrink-0">
            Check my price
          </ButtonLink>
        </div>
      </section>
    </main>
  );
}

// One screenshot of the app, framed in a hairline at the card radius, with a light and a dark version (the theme
// toggle picks one).
function Shot({ name, w, h, alt, crop }: { name: string; w: number; h: number; alt: string; crop: string }) {
  return (
    <figure data-slot={name} data-kind="product" className="overflow-hidden rounded-card border border-line bg-surface">
      <div className={`overflow-hidden ${crop}`}>
        {(["light", "dark"] as const).map((t) => (
          <Image key={t} src={`/home/${name}-${t}.webp`} width={w} height={h} alt={alt} sizes="(min-width: 1024px) 40vw, 100vw" className={`only-${t} h-full w-full object-cover object-top`} />
        ))}
      </div>
    </figure>
  );
}

// Real questions, honest answers (kept in step with /terms and /privacy).
const FAQ: [string, string][] = [
  ["Is MedAgent free?", "Yes. There are no ads and we don't sell your data. It's an early beta, so some features are still coming."],
  ["Is this a coupon site?", "No. MedAgent explains how your insurance priced the drug. It points to a drug maker's copay card only when the program is verified and your plan can use it."],
  ["Is the answer final?", "No. It's a suggestion from your numbers and public data, not a quote. Your insurer and pharmacy decide what you pay, so confirm with them."],
  ["Where do the prices come from?", "Your plan's deductible and copays, verified copay programs, and a fair-price reference from the government's survey of what pharmacies pay (NADAC). We don't have live pharmacy prices yet."],
  ["Do you see my insurance card?", "No. A scan is read on your phone and the photo never leaves it. Only the numbers you confirm are saved, encrypted."],
  ["Does it work with Medicare?", "Yes, including the Part D deductible stage. Drug makers' copay cards can't be used with Medicare or Medicaid, so we never suggest them there."],
  ["Why do I need an account?", "Results are tied to an account so your plan stays private and you can delete everything any time from Account."],
];
