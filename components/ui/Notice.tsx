const TONES = {
  success: "bg-success-bg text-success",
  warning: "border-[0.5px] border-warning-border bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
};

export default function Notice({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  return <div className={`rounded-lg px-3 py-2 text-sm ${TONES[tone]}`}>{children}</div>;
}
