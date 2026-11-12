// Determinate progress bar (model download, OCR). `value` is 0–1.
export default function Progress({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm text-muted">
        <span>{label}</span>
        <span className="num">{pct}%</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full origin-left rounded-full bg-brand transition-transform duration-(--dur-short) ease-out motion-reduce:transition-none" style={{ transform: `scaleX(${pct / 100})` }} />
      </div>
    </div>
  );
}
