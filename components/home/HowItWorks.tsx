
import { StatusChip } from "@/components/ui/Chip";

// Steps: the four stages a check really goes through, across the width as a real <ol>, each with a small, real piece
// of the interface underneath (same sample as the hero).
const STAGES = [
  { name: "Your plan", body: "Scan your insurance card and your latest EOB, or type the numbers. They're read on your phone; the photo never leaves it." },
  { name: "The charge", body: "Tell us the drug, how many and what the pharmacy asked for. That's all we need from the receipt." },
  { name: "The reasons", body: "Eight rules check your numbers: deductible, network, brand or generic, prior authorization, coupons and more. Each is Likely, Possible or Ruled out." },
  { name: "The fix", body: "What you should pay, the sentence to say at the counter, and the pharmacies near you on a map." },
];
// What each stage looks like in the app: small, real pieces of the interface (same sample as the hero).
const row = "flex items-center justify-between gap-3 py-2 text-[15px]";
const FRAGMENTS = [
  <div key="plan" className="space-y-1">
    <p className="text-[15px] font-semibold">Your plan, Medicare Part D</p>
    <p className={row}>Deductible <span className="num">$560 of $615 paid</span></p>
    <span className="block h-2.5 rounded-full bg-surface-2"><span className="block h-full w-[91%] rounded-full bg-brand" /></span>
    <p className={row}>Preferred brand <span className="num">$47 copay</span></p>
    <p className={row}>Generic <span className="num">$5 copay</span></p>
  </div>,
  <div key="charge" className="space-y-3 text-[15px]">
    {[["Prescription", "Eliquis 5 mg"], ["What you were charged", "$250.00"], ["Quantity", "60 tablets"]].map(([l, v]) => (
      <div key={l}>
        <p className="font-semibold">{l}</p>
        <p className="num mt-1 rounded-control bg-surface-2 px-3 py-2.5">{v}</p>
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
    <p className="num font-display text-[44px] leading-none font-extrabold tracking-(--tracking-display) text-brand-ink">$102</p>
    <p className="prose-serif rounded-control bg-surface-2 p-3 leading-6">&ldquo;Only $55 of my deductible is left. Could you recheck the claim?&rdquo;</p>
    <p className={row}>CVS Pharmacy <span className="num text-muted">0.6 mi</span></p>
  </div>,
];

export default function HowItWorks() {
  return (
    <ol data-reveal className="grid gap-x-(--gap-columns) gap-y-(--space-2xl) sm:grid-cols-2 lg:grid-cols-4">
      {STAGES.map((s, i) => (
        <li key={s.name} className="flex flex-col gap-(--space-md) border-t border-line pt-(--space-lg)">
          <h3 className="text-ink">{s.name}</h3>
          <p className="prose-serif text-base leading-7 text-ink">{s.body}</p>
          <div data-ui className="mt-auto rounded-card border border-line bg-surface p-(--space-md) text-ink">
            {FRAGMENTS[i]}
          </div>
        </li>
      ))}
    </ol>
  );
}
