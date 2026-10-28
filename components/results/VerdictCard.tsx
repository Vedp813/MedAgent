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
    <section aria-label="Your answer" className="rise relative overflow-hidden rounded-[16px] bg-surface p-5 shadow-glow sm:p-6">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-brand" />
      {label && <p className="mb-3 text-sm font-medium text-muted">{example ? <Chip tone="brand">{label}</Chip> : label}</p>}

      <p className="text-[15px] text-muted">
        You paid <span className={`num text-xl font-semibold ${overcharged ? "text-coral line-through decoration-2" : "text-ink"}`}>{usd(paid)}</span>
      </p>

      {!repeats && <h2 className="mt-2 font-display text-2xl leading-8 font-bold text-ink sm:text-[28px]">{v.headline}</h2>}

      {v.shouldPay !== null && (
        <>
          {repeats ? (
            <h2 className="mt-3 text-[15px] font-normal text-muted">You should pay about</h2>
          ) : (
            <p className="mt-3 text-[15px] text-muted">You should pay about</p>
          )}
          <p className="num text-5xl leading-none font-semibold tracking-tight text-brand-ink sm:text-[56px]">
            {example ? usd(v.shouldPay) : <CountUp value={v.shouldPay} />}
          </p>
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {source && <PriceChip source={source} />}
        {v.kind === "depends_on_deductible" && <PriceChip source="Plan data" />}
        {overcharged && (
          <Chip tone="brand" icon={<PiggyBank size={14} aria-hidden />}>
            Save {usd(v.savings!)}
          </Chip>
        )}
      </div>

      <p className="mt-4 text-base leading-6 text-ink">{v.action}</p>

      <div className="mt-5 flex flex-col gap-2">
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
        <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
          Fair-price reference <span className="num font-medium text-ink">{usd(fairPrice)}</span>
          <PriceChip source="Fair-price reference" />
        </p>
      )}
      <p className="mt-4 border-t border-line pt-3 text-[13px] leading-5 text-muted">
        A suggestion based on the details you gave, not a fixed price. Your insurer and pharmacy decide what you pay, so
        confirm with them.{" "}
        <Link href="/terms" className="font-medium text-brand-ink underline">
          Terms
        </Link>
      </p>
    </section>
  );
}

export function VerdictSkeleton() {
  return (
    <div role="status" aria-label="Checking your price" className="space-y-3 rounded-[16px] bg-surface p-6 shadow-glow">
      <div className="skeleton h-5 w-40 rounded-[12px]" />
      <div className="skeleton h-8 w-full rounded-[12px]" />
      <div className="skeleton h-14 w-56 rounded-[12px]" />
      <div className="skeleton h-4 w-full rounded-[12px]" />
      <div className="skeleton h-12 w-full rounded-[12px]" />
    </div>
  );
}
