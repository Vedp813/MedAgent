"use client";

import { useId, useState } from "react";
import { diagnose } from "@/core/diagnose";
import { ELIQUIS, plan } from "@/core/fixtures/diagnosis";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n % 1 ? 2 : 0 });

// The hero's live thing: move "deductible paid so far" and the real engine (core/diagnose.ts, the same code the
// results page runs) recomputes what this sample patient should pay. Sample: Medicare Part D, so the Eliquis co-pay
// card is ruled out by law and the deductible decides the answer — $250 is right in the deductible stage, $47 after.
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
    <div data-ui className="w-full max-w-[620px] rounded-[16px] bg-surface p-5 text-ink sm:p-7">
      <p className="text-[15px] text-muted">Sample check · Eliquis 5 mg, 60 tablets · Medicare Part D</p>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div>
          <p className="text-[15px] text-muted">Charged at the counter</p>
          <p className={`num text-2xl font-semibold ${over ? "text-coral line-through decoration-2" : "text-ink"}`}>{usd(CHARGED)}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-[15px] text-muted">You should pay about</p>
          <p className="num font-display text-[56px] leading-none font-extrabold tracking-[-0.035em] text-brand-ink" aria-live="polite">
            {usd(shouldPay)}
          </p>
        </div>
      </div>

      {/* The engine's own next step: why the number is what it is (headline = the big number, so not repeated). */}
      <p className="prose-serif mt-4 min-h-18 text-[17px] leading-6">{verdict.action}</p>

      <label htmlFor={sliderId} className="mt-5 flex items-baseline justify-between gap-3 text-[15px]">
        <span className="font-medium">Deductible paid so far</span>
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
        className="capsule-range mt-3 w-full"
      />
      <p className="mt-4 text-sm text-muted">Move it: the same rules as a real check run on your device. A suggestion, not a quote.</p>
    </div>
  );
}
