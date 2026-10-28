"use client";

import { useState } from "react";

// taste-skill blueprint "Sentences with switches": each reason the price can be wrong is one plain sentence ending in
// a real switch. On, the band fills with colour and the consequence appears. Figures come from the sample on this
// page (Part D, $615 deductible, $47 copay) and the verified Eliquis co-pay card — nothing invented.
const REASONS = [
  { says: "Your deductible isn't met yet.", then: "Until it is, you pay the plan's full price. In the sample above: $250 now, $47 once the $615 is used.", fill: "var(--brand-soft)" },
  { says: "The pharmacy is out of network.", then: "Your plan may pay little or nothing there. The same drug in network can cost just your copay.", fill: "var(--amber-soft)" },
  { says: "You got the brand; a generic exists.", then: "Same medicine, same strength. The generic usually costs a fraction, and you can ask for it.", fill: "var(--surface-2)" },
  { says: "Paying cash would cost less.", then: "When the cash price is below your copay, we tell you. You can skip insurance for that fill.", fill: "var(--coral-soft)" },
  { says: "The drug maker has a copay card.", then: "With its co-pay card, Eliquis is about $10 instead of $250 on commercial plans. Medicare can't use them.", fill: "var(--brand-soft)" },
];

export default function ReasonSwitches() {
  const [on, setOn] = useState<boolean[]>(REASONS.map((_, i) => i === 0 || i === 4));
  return (
    <ul className="-mx-4 sm:-mx-6 lg:-mx-10">
      {REASONS.map((r, i) => (
        <li
          key={r.says}
          data-reveal-item
          style={{ background: on[i] ? r.fill : "transparent", "--i": i } as React.CSSProperties}
          className="transition-colors duration-300"
        >
          {/* Wide: sentence | consequence | switch on one 12-column row (the consequence fills the middle, muted
              while off). Phone: the consequence opens under the sentence when switched on. */}
          <label className="flex min-h-33 cursor-pointer items-center gap-6 px-4 py-6 sm:px-6 lg:grid lg:min-h-[20vh] lg:grid-cols-12 lg:px-10">
            <span className="min-w-0 flex-1 lg:col-span-6">
              <span className={`block text-[24px] leading-tight font-bold tracking-[-0.02em] transition-colors duration-300 sm:text-[32px] lg:text-[36px] ${on[i] ? "text-ink" : "text-muted"}`}>
                {r.says}
              </span>
              <span className="acc-panel lg:hidden" style={on[i] ? { gridTemplateRows: "1fr" } : undefined}>
                <span>
                  <span className="prose-serif block max-w-[60ch] pt-2 text-[15px] leading-6 text-ink sm:text-[17px] sm:leading-7">{r.then}</span>
                </span>
              </span>
            </span>
            <span className={`prose-serif hidden text-[17px] leading-7 transition-colors duration-300 lg:col-span-4 lg:col-start-7 lg:block ${on[i] ? "text-ink" : "text-muted"}`}>
              {r.then}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={on[i]}
              aria-label={r.says}
              onClick={() => setOn((s) => s.map((v, j) => (j === i ? !v : v)))}
              className={`relative h-11 w-19 shrink-0 rounded-full lg:col-start-12 lg:justify-self-end transition-colors duration-200 ${on[i] ? "bg-brand" : "bg-line-strong"}`}
            >
              <span
                aria-hidden
                className={`absolute top-1 left-1 h-9 w-9 rounded-full bg-surface transition-transform duration-240 ease-[var(--ease-out)] ${on[i] ? "translate-x-8" : ""}`}
              />
            </button>
          </label>
        </li>
      ))}
    </ul>
  );
}
