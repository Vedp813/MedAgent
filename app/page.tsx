import Form from "next/form";
import Image from "next/image";
import HeroDemo from "@/components/home/HeroDemo";
import HowItWorks from "@/components/home/HowItWorks";
import ReasonSwitches from "@/components/home/ReasonSwitches";
import { LogoMark } from "@/components/ui/Logo";
import Reveal from "@/components/ui/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import SubmitButton from "@/components/ui/SubmitButton";
import { buttonClass, card } from "@/components/ui/styles";
import { PLAN_TYPE_LABEL, type Plan } from "@/core/plan";
import { getPlan } from "@/lib/plan/store";
import { getSessionEmail } from "@/lib/supabase/server";

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
function planSummary(plan: Plan | null): string {
  if (!plan) return "Not added — we can't see your deductible, so the answer will be less precise.";
  if (plan.planType === "none") return "No insurance — we'll look for the cheapest way to pay cash.";
  const type = plan.planType ? PLAN_TYPE_LABEL[plan.planType] : "Insurance";
  const left = plan.deductibleTotal !== null && plan.deductibleMet !== null ? `${money(Math.max(0, plan.deductibleTotal - plan.deductibleMet))} of deductible left` : "deductible not known";
  return `${type} · ${left}`;
}

export default async function Home({ searchParams }: PageProps<"/">) {
  const [prefill, plan, email] = await Promise.all([searchParams, getPlan(), getSessionEmail()]); // "Edit check" from /results sends the previous values back
  const value = (key: string) => (typeof prefill[key] === "string" ? prefill[key] : undefined);

  return (
    <main className="pb-0">
      {/* Hero (taste-skill "Fragment on a shaped stage"): the headline top-left; a flat brand stage cut with the
          capsule's round end bleeds off the right and bottom, carrying the live sample check. */}
      <section className="relative overflow-hidden lg:min-h-[calc(100svh-4rem)]">
        <div className="relative z-10 px-4 pt-8 sm:px-6 lg:max-w-[46%] lg:pt-20 lg:pl-10">
          <h1 className="font-display text-[10vw] leading-[0.95] font-extrabold tracking-[-0.035em] text-ink sm:text-[clamp(52px,5.2vw,80px)]">
            <span className="block">Why $250,</span>
            <span className="block">not $10?</span>
          </h1>
          <p className="prose-serif mt-6 max-w-[40ch] text-lg leading-7 text-ink">
            MedAgent reads your insurance plan, explains the price the pharmacy asked for, and tells you what you should pay
            and where to pay less.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <ButtonLink href="#check">Check my price</ButtonLink>
            <a href="/ask" className="press text-[15px] font-semibold text-brand-ink underline-offset-4 hover:underline">
              or ask a question
            </a>
          </div>
        </div>

        <div className="shutter mt-10 bg-brand px-4 pt-4 pb-10 rounded-tl-[72px] sm:px-6 lg:absolute lg:top-[40%] lg:right-0 lg:bottom-0 lg:left-[40%] lg:mt-0 lg:pt-14 lg:pb-14 lg:pl-14 lg:rounded-tl-[240px]">
          <div className="lg:ml-16">
            <HeroDemo />
          </div>
        </div>
      </section>

      {/* The check. GET form: works before JavaScript loads, and /results is a shareable URL. next/form prefetches
          /results/loading.tsx, so the button switches to the loading skeleton instantly. */}
      <Reveal id="check" aria-labelledby="check-title" className="mx-auto grid max-w-[1600px] scroll-mt-20 gap-10 px-4 py-24 sm:px-6 md:grid-cols-[5fr_7fr] lg:px-10 lg:py-40">
        <div data-reveal-item className="space-y-6">
          <h2 id="check-title" className="font-display text-[clamp(2rem,1.3rem+3.2vw,4rem)] leading-[0.95] font-extrabold tracking-[-0.035em] text-ink">
            Check your price
          </h2>
          <p className="prose-serif max-w-[40ch] text-lg leading-7 text-ink">
            Everything is on your receipt, your prescription label and your insurance card. Add your plan first and the answer
            knows your deductible.
          </p>
          <div className="flex flex-col gap-3 rounded-[20px] bg-surface-2 p-5">
            <p className="text-[15px] font-semibold text-ink">Your plan</p>
            <p className="text-[15px] text-muted">{planSummary(plan)}</p>
            <ButtonLink href="/plan?next=/%23check" variant={plan ? "secondary" : "primary"} size="sm" className="self-start">
              {plan ? "Edit plan" : "Add your plan"}
            </ButtonLink>
          </div>
        </div>

        <Form action="/results" data-reveal-item style={{ "--i": 1 } as React.CSSProperties} className={`${card} space-y-5 p-5 sm:p-7`}>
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
            <div className="grid gap-5 sm:grid-cols-2">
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
      </Reveal>

      <Reveal aria-labelledby="how-title" className="mx-auto max-w-[1600px] px-4 pb-24 sm:px-6 lg:px-10 lg:pb-40">
        <div className="grid gap-6 pb-12 lg:grid-cols-12">
          <h2 id="how-title" data-reveal-item className="font-display text-[clamp(2rem,1.3rem+3.2vw,4rem)] leading-[0.95] font-extrabold tracking-[-0.035em] text-ink lg:col-span-5">
            How it works
          </h2>
          <p data-reveal-item style={{ "--i": 1 } as React.CSSProperties} className="prose-serif text-lg leading-7 text-ink lg:col-span-5 lg:col-start-7">
            Four steps, about a minute. The rules are fixed and written down, so the same numbers always give the same answer.
            No AI decides what you owe.
          </p>
        </div>
        <HowItWorks />
      </Reveal>

      <Reveal aria-labelledby="reasons-title" className="mx-auto max-w-[1600px] px-4 pb-24 sm:px-6 lg:px-10 lg:pb-40">
        <h2 id="reasons-title" data-reveal-item className="pb-10 font-display text-[clamp(2rem,1.3rem+3.2vw,4rem)] leading-[0.95] font-extrabold tracking-[-0.035em] text-ink">
          What we check
        </h2>
        <ReasonSwitches />
        <p className="prose-serif mt-8 max-w-[60ch] text-[17px] leading-7 text-ink">
          Plus prior authorization, step therapy, specialty pricing and copay accumulators: eight rules in all, each marked
          Likely, Possible or Ruled out for your numbers.
        </p>
      </Reveal>

      {/* Real screenshots of the app (a sample check, test data), each set inside the capsule. public/home/*.webp —
          re-shoot them when the results page changes. */}
      <Reveal aria-labelledby="get-title" className="mx-auto grid max-w-[1600px] gap-10 px-4 pb-24 sm:px-6 lg:grid-cols-12 lg:px-10 lg:pb-40">
        <div data-reveal-item className="space-y-6 lg:col-span-4">
          <h2 id="get-title" className="font-display text-[clamp(2rem,1.3rem+3.2vw,4rem)] leading-[0.95] font-extrabold tracking-[-0.035em] text-ink">
            What you get back
          </h2>
          <p className="prose-serif max-w-[40ch] text-lg leading-7 text-ink">
            One answer with its source, the reason in your own numbers, the words to say at the counter, and the pharmacies
            around you.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-[2fr_3fr] lg:col-span-8">
          <Shot name="answer" w={794} h={1110} alt="The answer for a sample check: you paid $250, you should pay about $102, save $148" className="sm:row-span-2 px-8 pt-14 pb-0 [border-radius:999px_999px_40px_40px]" crop="aspect-[794/1000]" i={1} />
          <Shot name="map" w={1556} h={896} alt="Pharmacies near the sample ZIP code on a map, the nearest 0.6 miles away" className="p-4 rounded-[999px]" crop="aspect-[1556/896] rounded-[999px]" i={2} />
          <Shot name="reason" w={824} h={324} alt="A reason card: deductible not met yet, marked Likely, with $55 of the $615 deductible left" className="px-10 py-8 rounded-[999px]" crop="aspect-[824/324]" i={3} />
        </div>
      </Reveal>

      <Reveal aria-labelledby="faq-title" className="mx-auto grid max-w-[1600px] gap-8 px-4 pb-24 sm:px-6 lg:grid-cols-12 lg:px-10 lg:pb-40">
        <h2 id="faq-title" className="font-display text-[clamp(2rem,1.3rem+3.2vw,4rem)] leading-[0.95] font-extrabold tracking-[-0.035em] text-ink lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
          Questions
        </h2>
        <div className="space-y-2 lg:col-span-8">
          {FAQ.map(([q, a], i) => (
            <details key={q} name="faq" data-reveal-item style={{ "--i": i } as React.CSSProperties} className="faq group rounded-[20px] bg-surface-2 open:bg-brand open:text-on-brand">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                {q}
                <span aria-hidden className="relative h-4 w-4 shrink-0">
                  <span className="absolute top-1/2 left-0 h-[3px] w-4 -translate-y-1/2 rounded-full bg-current" />
                  <span className="absolute top-1/2 left-0 h-[3px] w-4 -translate-y-1/2 rotate-90 rounded-full bg-current transition-transform duration-240 ease-[var(--ease-out)] group-open:rotate-0" />
                </span>
              </summary>
              <div className="acc-panel">
                <div>
                  <p className="prose-serif max-w-[52ch] px-6 pb-6 text-[17px] leading-7">{a}</p>
                </div>
              </div>
            </details>
          ))}
        </div>
      </Reveal>

      {/* taste-skill blueprint "One word is the button": the whole band is the link, its top corners the capsule's ends. */}
      <a
        href="#check"
        className="group mx-4 flex lg:mx-10 min-h-[46svh] flex-col justify-between rounded-t-[72px] bg-brand p-6 text-on-brand transition-colors duration-0 hover:bg-ink hover:text-page focus-visible:bg-ink focus-visible:text-page sm:mx-6 sm:min-h-[60svh] sm:rounded-t-[200px] sm:p-10"
      >
        <span className="flex items-start justify-between gap-6">
          <span className="max-w-[26ch] pt-6 pl-6 text-[17px] font-medium sm:pl-16 sm:text-xl">About a minute. Have your receipt and insurance card handy.</span>
          <svg aria-hidden viewBox="0 0 48 48" className="mt-6 mr-4 h-8 w-8 shrink-0 transition-transform duration-240 ease-[var(--ease-out)] group-hover:translate-x-1 group-hover:-translate-y-1 sm:mt-16 sm:mr-20 sm:h-12 sm:w-12" fill="none" stroke="currentColor" strokeWidth="4">
            <path d="M12 36 36 12M16 12h20v20" />
          </svg>
        </span>
        <span className="flex items-end justify-between gap-4">
          <span className="font-display text-[26vw] leading-[0.78] font-extrabold tracking-[-0.05em] sm:text-[24vw]">Check</span>
          <LogoMark className="mb-[2vw] hidden h-[8vw] w-[8vw] sm:block" />
        </span>
      </a>
    </main>
  );
}

// One screenshot in its capsule, with a light and a dark version (the theme toggle picks one).
function Shot({ name, w, h, alt, className, crop, i }: { name: string; w: number; h: number; alt: string; className: string; crop: string; i: number }) {
  return (
    <figure data-reveal-item style={{ "--i": i } as React.CSSProperties} className={`overflow-hidden bg-brand-soft ${className}`}>
      <div className={`overflow-hidden rounded-[16px] ${crop}`}>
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
