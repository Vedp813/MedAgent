import Link from "next/link";

// Capsule mark (same drawing as app/icon.svg): half solid, half outline — a pill, and the gap between
// what you paid and what you should pay.
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden className={className}>
      <rect width="512" height="512" rx="112" className="fill-brand" />
      <g transform="rotate(-45 256 256)">
        <rect x="146" y="206" width="220" height="100" rx="50" fill="none" strokeWidth="20" className="stroke-on-brand" />
        <path d="M256 196H196a60 60 0 0 0 0 120H256z" className="fill-on-brand" />
      </g>
    </svg>
  );
}

export default function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-2" aria-label="MedAgent home">
      <LogoMark />
      <span className="font-display text-xl font-bold tracking-tight text-ink">
        Med<span className="text-brand-ink">Agent</span>
      </span>
    </Link>
  );
}
