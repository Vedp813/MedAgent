"use client";

import { Car, Navigation, Phone } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Chip } from "@/components/ui/Chip";
import { isOpenNow } from "@/lib/hours";
import type { Pharmacy } from "@/lib/services/PharmacyService";

const miles = (km: number) => (km * 0.621371).toFixed(1);
const noSubscribe = () => () => {};

// One pharmacy: initial avatar, name, open-now, address; distance big on the right (per-pharmacy prices aren't
// available until GoodRx data — we never invent one). The nearest row gets the brand badge and border.
export default function PharmacyRow({ p, nearest, selected, onSelect }: { p: Pharmacy; nearest: boolean; selected: boolean; onSelect: () => void }) {
  // Open-now depends on the viewer's clock: unknown (null) while server-rendering, worked out in the browser.
  const open = useSyncExternalStore(
    noSubscribe,
    () => (p.openingHours ? isOpenNow(p.openingHours) : null),
    () => null,
  );

  return (
    <li
      id={`pharmacy-${p.id}`}
      className={`rounded-card border bg-surface p-4 transition-colors ${nearest || selected ? "border-brand" : "border-line"} ${selected ? "bg-surface-2" : ""}`}
    >
      <button type="button" onClick={onSelect} aria-pressed={selected} className="flex w-full items-start gap-3 text-left active:opacity-80">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft font-display text-lg font-bold text-brand-ink">
          {p.name.charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-ink">{p.name}</span>
            {nearest && <Chip tone="brand">Nearest</Chip>}
          </span>
          {p.address && <span className="block text-sm text-muted">{p.address}</span>}
          {open !== null && (
            <span className={`mt-1 inline-flex items-center gap-1.5 text-sm font-medium ${open ? "text-brand-ink" : "text-muted"}`}>
              <span aria-hidden className={`h-2 w-2 rounded-full ${open ? "bg-brand" : "bg-faint"}`} />
              {open ? "Open now" : "Closed now"}
            </span>
          )}
        </span>
        <span className="shrink-0 text-right">
          <span className="num block text-[28px] leading-8 font-semibold text-ink">{miles(p.distanceKm)}</span>
          <span className="text-sm text-muted">miles</span>
        </span>
      </button>
      <div className="mt-3 flex flex-wrap gap-2 pl-13">
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-medium text-ink hover:bg-surface-2"
        >
          <Navigation size={16} aria-hidden /> Directions
        </a>
        {p.phone && (
          <a
            href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-medium text-ink hover:bg-surface-2"
          >
            <Phone size={16} aria-hidden /> Call
          </a>
        )}
        {p.driveThrough && (
          <span className="inline-flex h-11 items-center gap-2 rounded-full bg-surface-2 px-4 text-sm text-muted">
            <Car size={16} aria-hidden /> Drive-through
          </span>
        )}
      </div>
    </li>
  );
}

export function PharmacyRowsSkeleton() {
  return (
    <div role="status" aria-label="Finding pharmacies" className="space-y-3">
      <div className="skeleton h-64 rounded-card lg:h-[45vh]" />
      {[0, 1, 2].map((n) => (
        <div key={n} className="flex items-center gap-3 rounded-card border border-line bg-surface p-4">
          <div className="skeleton h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-5 w-2/3 rounded-control" />
            <div className="skeleton h-4 w-1/2 rounded-control" />
          </div>
          <div className="skeleton h-8 w-12 rounded-control" />
        </div>
      ))}
    </div>
  );
}
