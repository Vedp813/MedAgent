// Inline spinner; takes the text color of its parent.
export default function Spinner({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`} />;
}

// Placeholder card for anything still loading: says what we're waiting for, not just a gray box.
export function LoadingCard({ label, hint, className = "h-48" }: { label: string; hint?: string; className?: string }) {
  return (
    <div role="status" className={`flex flex-col items-center justify-center gap-1 rounded-xl border-[0.5px] border-gray-200 bg-white p-6 text-center ${className}`}>
      <span className="flex items-center gap-2 text-sm text-gray-700">
        <Spinner className="text-teal" />
        {label}
      </span>
      {hint && <span className="text-xs text-gray-500">{hint}</span>}
    </div>
  );
}
