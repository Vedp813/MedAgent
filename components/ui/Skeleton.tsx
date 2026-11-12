// Placeholder in the shape of what's coming (verdict, reasons, pharmacy rows) — never a blank "Checking…" screen.
export default function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`skeleton rounded-control ${className}`} />;
}
