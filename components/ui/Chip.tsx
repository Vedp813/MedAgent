import { CircleAlert, CircleCheck, CircleHelp, Info } from "lucide-react";

const TONES = {
  brand: "bg-brand-soft text-brand-ink",
  coral: "bg-coral-soft text-coral",
  amber: "bg-amber-soft text-amber",
  muted: "bg-surface-2 text-muted",
};

export function Chip({ tone = "muted", icon, children, title }: { tone?: keyof typeof TONES; icon?: React.ReactNode; children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] leading-[18px] font-medium ${TONES[tone]}`}>
      {icon}
      {children}
    </span>
  );
}

// Every price says where it came from (spec: "honest numbers").
export type PriceSource = "Estimate" | "Published price" | "Plan data" | "Copay card program" | "Fair-price reference";
const SOURCE_TITLE: Record<PriceSource, string> = {
  Estimate: "Calculated from your plan details and the price you were charged.",
  "Published price": "A price a pharmacy or drug maker publishes.",
  "Plan data": "From your plan details: deductible, copays and coinsurance.",
  "Copay card program": "The drug maker's copay card, from its official site. Commercial insurance only.",
  "Fair-price reference": "CMS NADAC: what pharmacies pay to buy the drug, plus a typical dispensing fee. Not what you pay at the counter.",
};

export function PriceChip({ source }: { source: PriceSource }) {
  return (
    <Chip title={SOURCE_TITLE[source]} icon={<Info size={12} aria-hidden />}>
      {source}
    </Chip>
  );
}

// Diagnosis status. Color is never the only signal: each chip has a word and an icon.
export type Status = "Likely" | "Possible" | "Ruled out";
export function StatusChip({ status }: { status: Status }) {
  if (status === "Likely") return <Chip tone="coral" icon={<CircleAlert size={14} aria-hidden />}>Likely</Chip>;
  if (status === "Possible") return <Chip tone="amber" icon={<CircleHelp size={14} aria-hidden />}>Possible</Chip>;
  return <Chip icon={<CircleCheck size={14} aria-hidden />}>Ruled out</Chip>;
}
