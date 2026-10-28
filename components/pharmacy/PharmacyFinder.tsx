"use client";

import { LocateFixed, Map as MapIcon, List, MessageCircle, Navigation } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Notice from "@/components/ui/Notice";
import Skeleton from "@/components/ui/Skeleton";
import { buttonClass } from "@/components/ui/styles";
import type { Pharmacy } from "@/lib/services/PharmacyService";
import PharmacyRow, { PharmacyRowsSkeleton } from "./PharmacyRow";

// Leaflet touches `window`, so the map only ever renders in the browser.
const PharmacyMap = dynamic(() => import("@/components/map/PharmacyMap"), { ssr: false, loading: () => <Skeleton className="h-full w-full rounded-none" /> });

// totalFound is set when the Free plan's 3-pharmacy limit hid some results.
export type PharmacyResult = { origin: { lat: number; lng: number }; radiusKm: number; pharmacies: Pharmacy[]; totalFound?: number };
const miles = (km: number) => `${(km * 0.621371).toFixed(1)} mi`;

// Opens the chat drawer on /results (ChatDrawer listens for this).
export const ASK_EVENT = "medagent:ask";
const LIST_START = 8; // rows shown before "Show all"

// `initial` lets a server page pre-load results (e.g. /results from the ZIP the user entered).
// `compact` = inside a chat reply: no search bar, shorter map and list so the card fits in the chat.
// `signedIn={false}` (public /pharmacies): searching goes to login first, with the search in `next`.
// `start` = run that search on arrival — how the search survives the login round trip (/pharmacies?zip= or ?locate=1).
// `actionBar` (results page): sticky bottom bar on phones with directions to the nearest pharmacy + Ask.
type Props = { initial?: PharmacyResult; compact?: boolean; signedIn?: boolean; start?: { zip?: string; locate?: boolean }; actionBar?: boolean };

export default function PharmacyFinder({ initial, compact = false, signedIn = true, start, actionBar = false }: Props) {
  const [result, setResult] = useState<PharmacyResult | null>(initial ?? null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState<string | null>(null); // what we're waiting for, shown to the user
  const [view, setView] = useState<"list" | "map">("list"); // phones only; wide screens show both
  const [showAll, setShowAll] = useState(false); // the list starts with the nearest few

  useEffect(() => {
    if (start?.zip) load({ zip: start.zip });
    else if (start?.locate) locateMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  const router = useRouter();
  const toLogin = (search: string) => router.push(`/login?next=${encodeURIComponent(`/pharmacies?${search}`)}`);

  async function load(params: Record<string, string>) {
    if (!signedIn) return toLogin(new URLSearchParams(params).toString());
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
    if (!signedIn) return toLogin("locate=1"); // ask for the location after login, not before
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
    if ((result?.pharmacies.findIndex((p) => p.id === id) ?? 0) >= LIST_START) setShowAll(true); // a dot beyond the first rows
    requestAnimationFrame(() => document.getElementById(`pharmacy-${id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }

  const nearest = result?.pharmacies[0];
  const rows = result ? (compact || showAll ? result.pharmacies : result.pharmacies.slice(0, LIST_START)) : [];

  return (
    <section className="space-y-3">
      {!compact && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={locateMe} disabled={!!loading} className={buttonClass("primary")}>
            <LocateFixed size={20} aria-hidden /> Use my location
          </button>
          <form action={(f) => load({ zip: String(f.get("zip")) })} className="flex flex-1 gap-2">
            <label htmlFor="pharmacy-zip" className="sr-only">
              ZIP code
            </label>
            <input
              id="pharmacy-zip"
              name="zip"
              required
              inputMode="numeric"
              pattern="\d{5}"
              maxLength={5}
              placeholder="or ZIP code"
              defaultValue={start?.zip}
              autoComplete="postal-code"
              className="num h-12 min-w-0 flex-1 rounded-[12px] border border-line-strong bg-surface-2 px-4 text-base text-ink placeholder:text-faint outline-none focus:border-brand"
            />
            <button disabled={!!loading} className={buttonClass("secondary")}>
              Search
            </button>
          </form>
        </div>
      )}

      {error && <Notice tone="danger">{error}</Notice>}
      {loading && (
        <>
          <p role="status" className="text-sm text-muted">
            {loading}
          </p>
          <PharmacyRowsSkeleton />
        </>
      )}

      {result && !loading && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[15px] text-muted">
              {result.pharmacies.length
                ? `${result.pharmacies.length} pharmacies within ${miles(result.radiusKm)}, nearest first`
                : `No pharmacies found within ${miles(result.radiusKm)}. Map data comes from OpenStreetMap and may be incomplete.`}
            </p>
            {!compact && result.pharmacies.length > 0 && (
              // Phones: list or map. Wide screens show both, so the toggle hides.
              <div role="group" aria-label="View" className="flex rounded-full bg-surface-2 p-1 lg:hidden">
                {(["list", "map"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={view === v}
                    onClick={() => setView(v)}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium ${view === v ? "bg-surface text-ink shadow-glow" : "text-muted"}`}
                  >
                    {v === "list" ? <List size={16} aria-hidden /> : <MapIcon size={16} aria-hidden />}
                    {v === "list" ? "List" : "Map"}
                  </button>
                ))}
              </div>
            )}
          </div>

          {result.pharmacies.length > 0 && (
            <div
              className={`overflow-hidden rounded-[16px] border border-line ${
                compact ? "h-56 sm:h-72" : `h-[60dvh] lg:block lg:h-[45vh] ${view === "map" ? "block" : "hidden"}`
              }`}
            >
              <PharmacyMap origin={result.origin} pharmacies={result.pharmacies} nearestId={nearest?.id} selectedId={selectedId} onSelect={select} />
            </div>
          )}

          <ul className={`space-y-3 ${compact ? "max-h-72 overflow-y-auto" : view === "map" ? "hidden lg:block" : ""}`}>
            {rows.map((p) => (
              <PharmacyRow key={p.id} p={p} nearest={p.id === nearest?.id} selected={p.id === selectedId} onSelect={() => select(p.id)} />
            ))}
          </ul>
          {rows.length < result.pharmacies.length && (
            <button type="button" onClick={() => setShowAll(true)} className={`${buttonClass("secondary")} w-full`}>
              Show all {result.pharmacies.length} pharmacies
            </button>
          )}
          {result.pharmacies.length > 0 && (
            <p className="text-sm text-muted">Prices by pharmacy aren&apos;t available yet. Ask for the cash price and compare it with our estimate.</p>
          )}
        </div>
      )}

      {actionBar && (
        // Phones: the best next step within thumb reach, above the tab bar.
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-1050 flex gap-2 border-t border-line bg-surface/95 p-3 backdrop-blur sm:hidden">
          {nearest && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${nearest.lat},${nearest.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`${buttonClass("primary")} min-w-0 flex-1`}
            >
              <Navigation size={20} aria-hidden /> <span className="truncate">Directions · {nearest.name}</span>
            </a>
          )}
          <button type="button" onClick={() => dispatchEvent(new Event(ASK_EVENT))} className={`${buttonClass(nearest ? "secondary" : "primary")} ${nearest ? "" : "flex-1"}`}>
            <MessageCircle size={20} aria-hidden /> Ask
          </button>
        </div>
      )}
    </section>
  );
}
