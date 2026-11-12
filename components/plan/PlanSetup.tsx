"use client";

import { ArrowLeft, Ban, ChevronRight, Keyboard, ScanLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createApiClient } from "@/core/api";
import type { Extraction } from "@/core/fields";
import { emptyPlan, NO_INSURANCE, type Plan } from "@/core/plan";
import Notice from "@/components/ui/Notice";
import { EobForm } from "./EobSection";
import PlanForm from "./PlanForm";
import ScanPlan from "./ScanPlan";

const api = createApiClient();

// "Your insurance": scan the card, enter by hand, or no insurance. Scan and manual both end in the same review form.
// If the scan looks like an EOB, it's offered as one (EOBs are saved separately, see EobSection).
export default function PlanSetup({ initial, next }: { initial: Plan | null; next: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"choose" | "scan" | "review" | "manual">(initial ? "manual" : "choose");
  const [extraction, setExtraction] = useState<Extraction | null>(null);
  const [error, setError] = useState<string>();
  const [asEob, setAsEob] = useState(false);

  async function noInsurance() {
    try {
      await api.savePlan(NO_INSURANCE);
      router.push(next);
      router.refresh();
    } catch {
      setError("We couldn't save that. Try again.");
    }
  }

  const back = (
    <button type="button" onClick={() => setMode("choose")} className="inline-flex h-11 items-center gap-1.5 text-sm font-medium text-brand-ink">
      <ArrowLeft size={16} aria-hidden /> Other options
    </button>
  );

  if (mode === "scan")
    return (
      <div className="space-y-3">
        {back}
        <ScanPlan
          onDone={(x) => {
            setExtraction(x);
            setAsEob(x.docType === "eob");
            setMode("review");
          }}
        />
      </div>
    );
  if (mode === "review" && extraction) {
    const found = Object.values(extraction.fields).filter((f) => f?.value !== null).length;
    if (asEob)
      return (
        <div className="space-y-3">
          {back}
          <Notice tone="info">
            This looks like an EOB, so we&apos;ll save it as one: a dated statement of how much of your deductible you&apos;ve used.{" "}
            <button type="button" className="font-semibold whitespace-nowrap text-brand-ink underline" onClick={() => setAsEob(false)}>
              It&apos;s my insurance card
            </button>
          </Notice>
          <EobForm initial={extraction.eob} confidences={extraction.fields} onSaved={() => setMode("choose")} />
        </div>
      );
    return (
      <div className="space-y-3">
        {back}
        <Notice tone={found ? "success" : "warning"}>
          {found ? `We found ${found} detail${found > 1 ? "s" : ""}. Check them, fix anything that's off, and fill in what's missing.` : "We couldn't find plan details in that image. Fill them in below or try another photo."}
        </Notice>
        <PlanForm initial={extraction.plan} confidences={extraction.fields} next={next} />
      </div>
    );
  }
  if (mode === "manual")
    return (
      <div className="space-y-3">
        {back}
        <PlanForm initial={initial ?? emptyPlan("manual")} confidences={null} next={next} />
      </div>
    );

  const options = [
    { icon: ScanLine, title: "Scan my card", body: "Take a photo of your insurance card or Summary of Benefits. Read on your device.", onClick: () => setMode("scan") },
    { icon: Keyboard, title: "Enter it myself", body: "Deductible, copays and preferred pharmacy. Skip anything you don't know.", onClick: () => setMode("manual") },
    { icon: Ban, title: "No insurance", body: "I pay cash. Show me the cheapest way to buy it.", onClick: noInsurance },
  ];
  // A choice between three: rows parted by hairlines, each one full-width button (no icon tiles).
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-line border-y border-line">
        {options.map(({ icon: Icon, title, body, onClick }) => (
          <li key={title}>
            <button type="button" onClick={onClick} className="group flex w-full items-center gap-(--space-md) py-(--space-lg) text-left hover:bg-surface-2">
              <Icon size={24} aria-hidden className="shrink-0 text-brand-ink" />
              <span className="min-w-0 flex-1">
                <span className="block text-(length:--text-title) font-semibold text-ink">{title}</span>
                <span className="block text-base leading-6 text-muted">{body}</span>
              </span>
              <ChevronRight size={20} aria-hidden className="shrink-0 text-muted transition-transform duration-(--dur-short) ease-out group-hover:translate-x-1 motion-reduce:transition-none" />
            </button>
          </li>
        ))}
      </ul>
      {error && <Notice tone="danger">{error}</Notice>}
    </div>
  );
}
