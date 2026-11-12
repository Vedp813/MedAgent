import { ArrowRight, ExternalLink, PiggyBank } from "lucide-react";
import Link from "next/link";
import type { Verdict } from "@/core/diagnose";
import { ButtonLink } from "@/components/ui/Button";
import { Chip, PriceChip, type PriceSource } from "@/components/ui/Chip";
import CountUp from "./CountUp";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

// Answer first. Everything here comes from ONE engine verdict (core/diagnose.ts), so the headline, the big
// number and the action always agree. NADAC appears only as a labeled fair-price reference.
export default function VerdictCard({
  verdict: v,
  paid,
  fairPrice,
  label,
  cta,
  example = false,
}: {
  verdict: Verdict;
  paid: number;
  fairPrice: number | null;
  label?: string;
  cta: { href: string; label: string };
  example?: boolean;
}) {
  const overcharged = (v.savings ?? 0) >= 1;
  const source: PriceSource | null = v.source;
  // "You should pay about $102" as the headline would repeat the big number right below it: say it once.
  const repeats = v.shouldPay !== null && v.headline.startsWith("You should pay about");

  return (
    // The corrected receipt (same object as the home page's sample): what you were charged, struck through when it's
    // too high, over what you should pay, set large.
    <section aria-label="Your answer" className="rise rounded-card border border-line bg-surface p-6 sm:p-8">
      {label && (
        <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-line pb-4 text-sm text-muted">
          <span>{example ? "Sample check" : "Your check"}</span>
          <span className="num">{label}</span>
        </p>
      )}

      <dl className="num divide-y divide-line">
        <div className="flex items-baseline justify-between gap-6 py-4">
          <dt>Charged at the counter</dt>
          <dd className={`text-xl font-semibold ${overcharged ? "text-coral line-through decoration-2" : "text-ink"}`}>{usd(paid)}</dd>
        </div>
        {!repeats && (
          <div className="py-4">
            <dt className="sr-only">Verdict</dt>
            <dd>
              <h2 className="text-(length:--text-title) leading-tight text-ink">{v.headline}</h2>
            </dd>
          </div>
        )}
        {v.shouldPay !== null && (
          <div className="space-y-3 py-5">
            <dt>{repeats ? <h2 className="text-lg font-semibold text-ink">You should pay about</h2> : <span className="text-lg font-semibold">You should pay about</span>}</dt>
            <dd className="font-display text-(length:--text-display-s) leading-none font-extrabold tracking-(--tracking-display) text-brand-ink">
              {example ? usd(v.shouldPay) : <CountUp value={v.shouldPay} />}
            </dd>
          </div>
        )}
      </dl>

      <div className="flex flex-wrap items-center gap-2">
        {source && <PriceChip source={source} />}
        {v.kind === "depends_on_deductible" && <PriceChip source="Plan data" />}
        {overcharged && (
          <Chip tone="brand" icon={<PiggyBank size={14} aria-hidden />}>
            Save {usd(v.savings!)}
          </Chip>
        )}
      </div>

      <p className="prose-serif mt-5 border-t border-line pt-4 text-lg leading-7 text-ink">{v.action}</p>

      <div className="mt-6 flex flex-col gap-2">
        {v.link && (
          <a href={v.link} target="_blank" rel="noopener noreferrer" className="press inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line-strong px-5 font-semibold text-ink hover:bg-surface-2">
            Get the free copay card <ExternalLink size={18} aria-hidden />
          </a>
        )}
        <ButtonLink href={cta.href} full className="sm:w-full">
          {cta.label} <ArrowRight size={20} aria-hidden />
        </ButtonLink>
      </div>

      {fairPrice !== null && (
        <p className="mt-5 flex flex-wrap items-center gap-2 text-sm text-muted">
          Fair-price reference <span className="num font-semibold text-ink">{usd(fairPrice)}</span>
          <PriceChip source="Fair-price reference" />
        </p>
      )}
      <p className="mt-4 border-t border-line pt-4 text-sm leading-5 text-muted">
        A suggestion based on the details you gave, not a fixed price. Your insurer and pharmacy decide what you pay, so
        confirm with them.{" "}
        <Link href="/terms" className="font-semibold text-brand-ink underline">
          Terms
        </Link>
      </p>
    </section>
  );
}

export function VerdictSkeleton() {
  return (
    <div role="status" aria-label="Checking your price" className="space-y-3 rounded-card border border-line bg-surface p-6 sm:p-8">
      <div className="skeleton h-5 w-40 rounded-control" />
      <div className="skeleton h-8 w-full rounded-control" />
      <div className="skeleton h-14 w-56 rounded-control" />
      <div className="skeleton h-4 w-full rounded-control" />
      <div className="skeleton h-12 w-full rounded-control" />
    </div>
  );
}
