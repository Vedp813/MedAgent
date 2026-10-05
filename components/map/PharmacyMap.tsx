"use client";

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { Pharmacy } from "@/lib/services/PharmacyService";

type Point = { lat: number; lng: number };
type Props = { origin: Point; pharmacies: Pharmacy[]; selectedId: string | null; onSelect: (id: string) => void };

// Fit the view to the user + results whenever the results change; pan to a pharmacy when it's selected.
function ViewController({ origin, pharmacies, selectedId }: Omit<Props, "onSelect">) {
  const map = useMap();
  useEffect(() => {
    const points: [number, number][] = [[origin.lat, origin.lng], ...pharmacies.map((p): [number, number] => [p.lat, p.lng])];
    map.fitBounds(points, { padding: [24, 24], maxZoom: 15 });
  }, [map, origin, pharmacies]);
  useEffect(() => {
    const p = pharmacies.find((x) => x.id === selectedId);
    if (p) map.panTo([p.lat, p.lng]);
  }, [map, pharmacies, selectedId]);
  return null;
}

export default function PharmacyMap({ origin, pharmacies, selectedId, onSelect }: Props) {
  return (
    <MapContainer center={[origin.lat, origin.lng]} zoom={13} scrollWheelZoom={false} className="h-full w-full">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <CircleMarker center={[origin.lat, origin.lng]} radius={7} pathOptions={{ color: "#fff", weight: 2, fillColor: "#2563eb", fillOpacity: 1 }}>
        <Tooltip>You are here</Tooltip>
      </CircleMarker>
      {pharmacies.map((p) => {
        const selected = p.id === selectedId;
        return (
          <CircleMarker
            key={p.id}
            center={[p.lat, p.lng]}
            radius={selected ? 11 : 8}
            pathOptions={{ color: "#fff", weight: 2, fillColor: selected ? "#0f6e50" : "#1d9e75", fillOpacity: 1 }}
            eventHandlers={{ click: () => onSelect(p.id) }}
          >
            <Tooltip>{p.name}</Tooltip>
          </CircleMarker>
        );
      })}
      <ViewController origin={origin} pharmacies={pharmacies} selectedId={selectedId} />
    </MapContainer>
  );
}
