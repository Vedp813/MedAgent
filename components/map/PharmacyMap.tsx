"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import type { Pharmacy } from "@/lib/services/PharmacyService";

type Point = { lat: number; lng: number };
type Props = { origin: Point; pharmacies: Pharmacy[]; nearestId?: string | null; selectedId: string | null; onSelect: (id: string) => void };

const miles = (km: number) => `${(km * 0.621371).toFixed(1)} mi`;
const LABELED = 1; // only the nearest carries its distance; labels on the rest overlap in dense areas (the list has them all)

// Label pins ("0.6 mi"), not dots — styled by .pin classes in globals.css (classes, not inline styles: CSP).
// ponytail: the label is distance; it becomes the price once per-pharmacy prices exist (GoodRx).
const pin = (label: string, cls: string) => L.divIcon({ className: "", iconSize: [0, 0], html: `<span class="pin ${cls}">${label}</span>` });

// Fit the view to the user + results whenever the results change; pan to a pharmacy when it's selected.
function ViewController({ origin, pharmacies, selectedId }: Pick<Props, "origin" | "pharmacies" | "selectedId">) {
  const map = useMap();
  useEffect(() => {
    const points: [number, number][] = [[origin.lat, origin.lng], ...pharmacies.map((p): [number, number] => [p.lat, p.lng])];
    const fit = () => map.fitBounds(points, { padding: [40, 40], maxZoom: 15 });
    fit();
    // The map can start hidden (0×0, e.g. the phone "List" view): Leaflet then draws gray tiles and a wrong view.
    // When the box gets a real size, tell Leaflet and fit again.
    let wasHidden = map.getContainer().clientWidth === 0;
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      const hidden = map.getContainer().clientWidth === 0;
      if (wasHidden && !hidden) fit();
      wasHidden = hidden;
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, origin, pharmacies]);
  useEffect(() => {
    const p = pharmacies.find((x) => x.id === selectedId);
    if (p) map.panTo([p.lat, p.lng]);
  }, [map, pharmacies, selectedId]);
  return null;
}

export default function PharmacyMap({ origin, pharmacies, nearestId, selectedId, onSelect }: Props) {
  return (
    <MapContainer center={[origin.lat, origin.lng]} zoom={13} scrollWheelZoom={false} className="h-full w-full">
      {/* Standard OSM tiles, toned down to gray by CSS (.leaflet-tile-pane in globals.css) so the pins stand out.
          ponytail: styled basemaps without a key need a vector renderer (OpenFreeMap + MapLibre, ~800 KB). */}
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Marker position={[origin.lat, origin.lng]} icon={pin("You", "pin-you")} keyboard={false} />
      {pharmacies.map((p, i) => {
        // The nearest few (and the selected one) get a distance label; the rest are dots, so clusters stay readable.
        const labeled = i < LABELED || p.id === selectedId;
        return (
          <Marker
            key={p.id}
            position={[p.lat, p.lng]}
            title={p.name}
            zIndexOffset={p.id === selectedId ? 1000 : p.id === nearestId ? 500 : labeled ? 100 : 0}
            icon={pin(labeled ? miles(p.distanceKm) : "", `${labeled ? "" : "pin-dot"} ${p.id === nearestId ? "pin-best" : ""} ${p.id === selectedId ? "pin-selected" : ""}`)}
            eventHandlers={{ click: () => onSelect(p.id) }}
          />
        );
      })}
      <ViewController origin={origin} pharmacies={pharmacies} selectedId={selectedId} />
    </MapContainer>
  );
}
