import { ChevronDown } from "lucide-react";
import { StatusChip, type Status } from "@/components/ui/Chip";
import CopyButton from "@/components/ui/CopyButton";
import { card } from "@/components/ui/styles";
import type { ReasonId } from "@/core/knowledge";
import { REASONS } from "./reasons";

// One reason: icon, title, status, one line with the user's own numbers (from the engine), and an expandable
// script to read or paste at the counter (from the knowledge base).
export default function ReasonCard({ reason, status, detail, script, i = 0 }: { reason: ReasonId; status: Status; detail: string; script: string; i?: number }) {
  const { title, icon: Icon } = REASONS[reason];
  return (
    <article id={`reason-${reason}`} className={`${card} rise scroll-mt-24 p-4`} style={{ "--i": i } as React.CSSProperties}>
      <div className="flex gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-surface-2 text-ink">
          <Icon size={24} aria-hidden />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-ink">{title}</h3>
            <StatusChip status={status} />
          </div>
          <p className="text-[15px] leading-6 text-muted">{detail}</p>
        </div>
      </div>
      <details className="group mt-2">
        <summary className="flex h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold text-brand-ink [&::-webkit-details-marker]:hidden">
          What to say <ChevronDown size={16} aria-hidden className="transition-transform duration-(--dur-short) ease-out group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div className="space-y-3 pb-1">
          <div className="rounded-control bg-surface-2 p-3">
            <p className="text-[13px] font-medium text-faint">Say this at the counter</p>
            <p className="mt-1 text-[15px] leading-6 text-ink">“{script}”</p>
          </div>
          <CopyButton text={script} label="Copy script" />
        </div>
      </details>
    </article>
  );
}

export function ReasonsSkeleton() {
  return (
    <div role="status" aria-label="Loading reasons" className="space-y-3">
      {[0, 1].map((n) => (
        <div key={n} className={`${card} flex gap-3 p-4`}>
          <div className="skeleton h-11 w-11 rounded-control" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-5 w-1/2 rounded-control" />
            <div className="skeleton h-4 w-full rounded-control" />
          </div>
        </div>
      ))}
    </div>
  );
}
