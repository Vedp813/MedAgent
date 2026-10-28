"use client";

import { useState } from "react";
import { StatusChip } from "@/components/ui/Chip";

// taste-skill blueprint "Accordion of tinted panels": one row of stages, dark to light in the brand hue. Wide: the
// open stage takes ~58% and the rest are slivers with their name reading upward. Phone: stacked bars, first open.
const STAGES = [
  { name: "Your plan", body: "Scan your insurance card and your latest EOB, or type the numbers. They're read on your phone; the photo never leaves it." },
  { name: "The charge", body: "Tell us the drug, how many and what the pharmacy asked for. That's all we need from the receipt." },
  { name: "The reasons", body: "Eight rules check your numbers: deductible, network, brand or generic, prior authorization, coupons and more. Each is Likely, Possible or Ruled out." },
  { name: "The fix", body: "What you should pay, the sentence to say at the counter, and the pharmacies near you on a map." },
];
// Flat tints of the brand, darkest first (color-mix keeps them in step with the light/dark theme). Ink per panel is
// chosen for ≥4.5:1 in both themes: white on the shaded brand, on-brand on the brand, page ink on the light tints.
const TINTS = ["color-mix(in srgb, var(--brand) 68%, black)", "var(--brand)", "color-mix(in srgb, var(--brand) 40%, var(--bg))", "color-mix(in srgb, var(--brand) 18%, var(--bg))"];
const INK = ["white", "var(--on-brand)", "var(--text)", "var(--text)"];

// What each stage looks like in the app: small, real pieces of the interface (same sample as the hero).
const row = "flex items-center justify-between gap-3 py-2 text-[15px]";
const FRAGMENTS = [
  <div key="plan" className="space-y-1">
    <p className="text-[15px] font-semibold">Medicare Part D · Your plan</p>
    <p className={row}>Deductible <span className="num">$560 of $615 paid</span></p>
    <span className="block h-2.5 rounded-full bg-surface-2"><span className="block h-full w-[91%] rounded-full bg-brand" /></span>
    <p className={row}>Preferred brand <span className="num">$47 copay</span></p>
    <p className={row}>Generic <span className="num">$5 copay</span></p>
  </div>,
  <div key="charge" className="space-y-3 text-[15px]">
    {[["Prescription", "Eliquis 5 mg"], ["What you were charged", "$250.00"], ["Quantity", "60 tablets"]].map(([l, v]) => (
      <div key={l}>
        <p className="font-medium">{l}</p>
        <p className="num mt-1 rounded-[12px] bg-surface-2 px-3 py-2.5">{v}</p>
      </div>
    ))}
  </div>,
  <ul key="reasons" className="text-[15px]">
    {([["Deductible not met yet", "Likely"], ["Prior authorization", "Possible"], ["Drug maker copay card", "Ruled out"], ["Paying cash is cheaper", "Ruled out"]] as const).map(([l, s]) => (
      <li key={l} className={row}>
        {l} <StatusChip status={s} />
      </li>
    ))}
  </ul>,
  <div key="fix" className="space-y-3 text-[15px]">
    <p>You should pay about</p>
    <p className="num font-display text-[44px] leading-none font-extrabold tracking-[-0.035em] text-brand-ink">$102</p>
    <p className="prose-serif rounded-[12px] bg-surface-2 p-3 leading-6">&ldquo;Only $55 of my deductible is left. Could you recheck the claim?&rdquo;</p>
    <p className={row}>CVS Pharmacy <span className="num text-muted">0.6 mi</span></p>
  </div>,
];

export default function HowItWorks() {
  const [open, setOpen] = useState(0);
  return (
    <ol className="flex flex-col overflow-hidden rounded-[28px] lg:h-[520px] lg:flex-row">
      {STAGES.map((s, i) => {
        const isOpen = open === i;
        return (
          <li
            key={s.name}
            data-reveal-item
            style={{ background: TINTS[i], color: INK[i], "--i": i } as React.CSSProperties}
            className={`relative min-w-0 transition-[flex-grow] duration-450 ease-[var(--ease-in-out)] lg:basis-0 ${isOpen ? "is-open lg:grow-[5.5]" : "lg:grow"}`}
          >
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-expanded={isOpen}
              aria-controls={`stage-${i}`}
              className="flex h-16 w-full items-center px-5 text-left text-lg font-bold lg:absolute lg:inset-0 lg:h-full lg:items-end lg:p-6"
            >
              <span className={isOpen ? "lg:sr-only" : "lg:[writing-mode:vertical-rl] lg:rotate-180 lg:text-xl"}>{s.name}</span>
            </button>
            <div id={`stage-${i}`} className="acc-panel lg:pointer-events-none lg:absolute lg:inset-0 lg:block">
              <div>
                <div
                  className={`px-5 pb-6 transition-opacity duration-300 lg:flex lg:h-full lg:flex-col lg:justify-between lg:p-8 ${isOpen ? "opacity-100 delay-150" : "lg:opacity-0"}`}
                >
                  <h3 className="hidden text-[40px] leading-none font-bold tracking-[-0.03em] lg:block">{s.name}</h3>
                  <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                    <p className="prose-serif max-w-[36ch] text-[17px] leading-7 lg:text-lg">{s.body}</p>
                    <div data-ui className="w-full max-w-[340px] shrink-0 rounded-[16px] bg-surface p-4 text-ink">
                      {FRAGMENTS[i]}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
