import { BadgePercent, CreditCard, FileCheck, FlaskConical, ListOrdered, Pill, Store, Wallet, type LucideIcon } from "lucide-react";
import { REASONS as KB, type ReasonId } from "@/core/knowledge";

// UI for the 8 reasons: icon + a one-line blurb (home page grid). Titles, explanations and counter scripts come
// from the knowledge base (core/knowledge/reasons.json), so web and mobile show the same words.
const UI: Record<ReasonId, { icon: LucideIcon; blurb: string }> = {
  DEDUCTIBLE_NOT_MET: { icon: Wallet, blurb: "Until you've paid your deductible, you pay the full price." },
  WRONG_NETWORK: { icon: Store, blurb: "Non-preferred or out-of-network pharmacies can charge more." },
  DAW_CODE: { icon: Pill, blurb: "A “dispense as written” note can block the cheaper generic." },
  PRIOR_AUTH: { icon: FileCheck, blurb: "Your plan may want your doctor's approval before it pays." },
  STEP_THERAPY: { icon: ListOrdered, blurb: "Your plan may want you to try a cheaper drug first." },
  NO_COUPON: { icon: BadgePercent, blurb: "A copay card or a published cash price can beat your insurance." },
  SPECIALTY_RX: { icon: FlaskConical, blurb: "Specialty drugs have their own tier, rules and pharmacies." },
  ACCUMULATOR_ADJUSTER: { icon: CreditCard, blurb: "Some plans don't count copay-card help toward your deductible." },
};

export const REASONS = Object.fromEntries(
  (Object.keys(UI) as ReasonId[]).map((id) => [id, { title: KB[id].title, ...UI[id] }]),
) as Record<ReasonId, { title: string; icon: LucideIcon; blurb: string }>;
