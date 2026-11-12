import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";

// Inline message, and the EmptyState / ErrorState of the design system: friendly copy plus, optionally, the next action.
const TONES = {
  success: { box: "bg-brand-soft text-ink", icon: <CircleCheck size={20} className="text-brand-ink" aria-hidden /> },
  info: { box: "bg-surface-2 text-ink", icon: <Info size={20} className="text-muted" aria-hidden /> },
  warning: { box: "bg-amber-soft text-ink", icon: <TriangleAlert size={20} className="text-amber" aria-hidden /> },
  danger: { box: "bg-coral-soft text-ink", icon: <CircleAlert size={20} className="text-coral" aria-hidden /> },
};

export default function Notice({ tone, children, action }: { tone: keyof typeof TONES; children: React.ReactNode; action?: React.ReactNode }) {
  const t = TONES[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`flex gap-3 rounded-control px-4 py-3 text-[15px] leading-6 ${t.box}`}>
      <span className="mt-0.5 shrink-0">{t.icon}</span>
      <div className="min-w-0 flex-1 space-y-2">
        <div>{children}</div>
        {action}
      </div>
    </div>
  );
}
