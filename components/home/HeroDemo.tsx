"use client";

import { useId, useState } from "react";
import { diagnose } from "@/core/diagnose";
import { ELIQUIS, plan } from "@/core/fixtures/diagnosis";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n % 1 ? 2 : 0 });

// The signature: a corrected receipt. Move "deductible paid so far" and the real engine (core/diagnose.ts, the same
// code the results page runs) recomputes what this sample patient should pay. Sample: Medicare Part D, so the Eliquis
// co-pay card is ruled out by law and the deductible decides the answer — $250 is right in the deductible stage, $47
// after.
const DEDUCTIBLE = 615;
const CHARGED = 250;
const samplePlan = (met: number) =>
  plan({ planType: "medicare_d", deductibleTotal: DEDUCTIBLE, deductibleMet: met, oopMax: 2100, oopMet: met, tiers: { generic: null, preferredBrand: { kind: "copay", amount: 47 }, nonPreferredBrand: null, specialty: null } });

export default function HeroDemo() {
  const [met, setMet] = useState(560);
  const { verdict } = diagnose(samplePlan(met), ELIQUIS, { amount: CHARGED }, []);
  const shouldPay = verdict.shouldPay ?? CHARGED;
  const over = CHARGED - shouldPay >= 1;
  const sliderId = useId();

  return (
    <figure data-ui className="w-full rounded-card border border-line bg-surface p-5 text-ink sm:p-10">
      <figcaption className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-line pb-3 text-sm text-muted sm:pb-4">
        <span>Sample check</span>
        <span>Medicare Part D</span>
      </figcaption>

      <dl className="num divide-y divide-line">
        <div className="flex flex-col py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:py-4">
          <dt>Eliquis 5 mg, 60 tablets</dt>
          <dd className="text-sm text-muted sm:text-base">Preferred brand</dd>
        </div>
        <div className="flex items-baseline justify-between gap-6 py-3 sm:py-4">
          <dt>Charged at the counter</dt>
          <dd className={`text-xl font-semibold ${over ? "text-coral line-through decoration-2" : "text-ink"}`}>{usd(CHARGED)}</dd>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 py-4 sm:py-6">
          <dt className="text-lg font-semibold">You should pay about</dt>
          <dd className="font-display text-(length:--text-display) leading-none font-extrabold tracking-(--tracking-display) text-brand-ink" aria-live="polite">
            {usd(shouldPay)}
          </dd>
        </div>
      </dl>

      {/* The engine's own next step: why the number is what it is (the number itself is above, so not repeated). */}
      <p className="prose-serif min-h-18 border-t border-line pt-4 text-lg leading-7">{verdict.action}</p>

      <label htmlFor={sliderId} className="mt-6 flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">Deductible paid so far</span>
        <span className="num text-muted">
          {usd(met)} of {usd(DEDUCTIBLE)}
        </span>
      </label>
      <input
        id={sliderId}
        type="range"
        min={0}
        max={DEDUCTIBLE}
        step={5}
        value={met}
        onChange={(e) => setMet(Number(e.target.value))}
        aria-valuetext={`${usd(met)} of ${usd(DEDUCTIBLE)} deductible paid`}
        style={{ "--p": `${(met / DEDUCTIBLE) * 100}%` } as React.CSSProperties}
        className="capsule-range mt-4 w-full"
      />
      <p className="mt-4 text-sm text-muted">Move it: the same rules as a real check run on your device. A suggestion, not a quote.</p>
    </figure>
  );
}
