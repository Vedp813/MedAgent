"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { LoadingCard } from "@/components/ui/Spinner";
import type { Pharmacy } from "@/lib/services/PharmacyService";

// Leaflet touches `window`, so the map only ever renders in the browser.
const PharmacyMap = dynamic(() => import("@/components/map/PharmacyMap"), {
  ssr: false,
  loading: () => <LoadingCard label="Loading map…" className="h-full rounded-none border-0" />,
});

// totalFound is set when the Free plan's 3-pharmacy limit hid some results.
export type PharmacyResult = { origin: { lat: number; lng: number }; radiusKm: number; pharmacies: Pharmacy[]; totalFound?: number };
const miles = (km: number) => `${(km * 0.621371).toFixed(1)} mi`;

// `initial` lets a server page pre-load results (e.g. /results from the ZIP the user entered).
// `compact` = inside a chat reply: no search bar, shorter map and list so the card fits in the chat.
export default function PharmacyFinder({ initial, compact = false }: { initial?: PharmacyResult; compact?: boolean }) {
  const [result, setResult] = useState<PharmacyResult | null>(initial ?? null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState<string | null>(null); // what we're waiting for, shown to the user

  async function load(params: Record<string, string>) {
    setLoading("Searching OpenStreetMap for pharmacies…");
    setError(undefined);
    try {
      const res = await fetch(`/api/pharmacies?${new URLSearchParams(params)}`);
      const json = await res.json();
      if (!res.ok) return setError(json.error);
      setResult(json);
      setSelectedId(null);
    } catch {
      setError("Couldn't reach MedAgent. Check your connection and try again.");
    } finally {
      setLoading(null);
    }
  }

  function locateMe() {
    if (!navigator.geolocation) return setError("Location isn't available on this device — enter a ZIP code instead.");
    setLoading("Getting your location…");
    setError(undefined);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => load({ lat: String(coords.latitude), lng: String(coords.longitude) }),
      () => {
        setLoading(null);
        setError("We couldn't get your location — enter a ZIP code instead.");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }

  function select(id: string) {
    setSelectedId(id);
    document.getElementById(`pharmacy-${id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <section className="space-y-3">
      <div className={`flex-col gap-2 sm:flex-row ${compact ? "hidden" : "flex"}`}>
        <button
          type="button"
          onClick={locateMe}
          disabled={!!loading}
          className="h-12 rounded-lg bg-teal px-4 font-medium text-white disabled:opacity-60"
        >
          Use my location
        </button>
        <form action={(f) => load({ zip: String(f.get("zip")) })} className="flex flex-1 gap-2">
          <input
            name="zip"
            required
            inputMode="numeric"
            pattern="\d{5}"
            maxLength={5}
            placeholder="or ZIP code"
            autoComplete="postal-code"
            className="h-12 min-w-0 flex-1 rounded-lg border-[0.5px] border-gray-300 bg-white px-3 text-base outline-none focus:border-teal"
          />
          <button disabled={!!loading} className="h-12 rounded-lg border-[0.5px] border-gray-300 bg-white px-4 font-medium disabled:opacity-60">
            Search
          </button>
        </form>
      </div>

      {error && <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}

      {loading && <LoadingCard label={loading} hint="Busy map servers can take up to 30 seconds." className="h-72 sm:h-96" />}

      {result && !loading && (
        // Mobile: map, then list. Wide screens: list (280px) | map, as in the results page spec.
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[280px_1fr]">
          <div
            className={`overflow-hidden rounded-xl border-[0.5px] border-gray-300 lg:order-2 ${compact ? "h-56 sm:h-72" : "h-72 sm:h-96 lg:h-[36rem]"}`}
          >
            <PharmacyMap origin={result.origin} pharmacies={result.pharmacies} selectedId={selectedId} onSelect={select} />
          </div>

          <div className="space-y-2 lg:order-1">
            <p className="text-sm text-gray-600">
              {result.pharmacies.length
                ? `${result.pharmacies.length} pharmacies within ${miles(result.radiusKm)}`
                : `No pharmacies found within ${miles(result.radiusKm)}. Map data comes from OpenStreetMap and may be incomplete.`}
            </p>
            {result.totalFound && (
              <p className="text-xs text-gray-500">
                Showing the {result.pharmacies.length} nearest of {result.totalFound}.{" "}
                <a href="/dashboard/plan" className="underline">
                  MedAgent Plus
                </a>{" "}
                shows all of them.
              </p>
            )}

            <ul className={`space-y-2 overflow-y-auto ${compact ? "max-h-60" : "max-h-[28rem] lg:max-h-[34rem]"}`}>
              {result.pharmacies.map((p) => (
                <li
                  key={p.id}
                  id={`pharmacy-${p.id}`}
                  className={`rounded-xl border-[0.5px] bg-white p-4 ${p.id === selectedId ? "border-teal" : "border-gray-300"}`}
                >
                  <button type="button" onClick={() => select(p.id)} className="w-full text-left">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium">{p.name}</p>
                      <p className="shrink-0 text-sm text-gray-600">{miles(p.distanceKm)}</p>
                    </div>
                    {p.address && <p className="text-sm text-gray-600">{p.address}</p>}
                    {p.openingHours && <p className="text-xs text-gray-500">Hours: {p.openingHours}</p>}
                  </button>
                  <div className="mt-3 flex flex-wrap gap-2 text-sm">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-11 items-center rounded-lg border-[0.5px] border-gray-300 px-3"
                    >
                      Directions
                    </a>
                    {p.phone && (
                      <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className="flex h-11 items-center rounded-lg border-[0.5px] border-gray-300 px-3">
                        Call
                      </a>
                    )}
                    {p.driveThrough && <span className="flex h-11 items-center rounded-full bg-success-bg px-3 text-success">Drive-through</span>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
