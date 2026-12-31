"use client";

import { useMemo } from "react";
import CityMap from "@/components/CityMap";

interface MapItem {
  id: string;
  kind: "restroom" | "kiosk";
  name: string;
  lat: number;
  lng: number;
  status?: string;
  safetyScore?: number;
  crossStreets?: string;
}

export default function PitstopMap({ center, items, selectedId, onSelect }: {
  center: { lat: number; lng: number };
  items: MapItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const places = useMemo(
    () =>
      // Two shapes, both in the category colour: solid for in service, hollow for closed or out. No score colours.
      items.map((i) => ({
        id: i.id,
        p: [i.lat, i.lng] as [number, number],
        n: i.name,
        t: i.kind === "restroom" ? [i.safetyScore !== undefined && `Scored ${i.safetyScore}/10`, i.status].filter(Boolean).join(", ") : `LinkNYC Wi-Fi${i.crossStreets ? `, ${i.crossStreets}` : ""}`,
        on: i.kind === "kiosk" || i.status === "Operational",
      })),
    [items]
  );
  const me = useMemo(() => [center.lat, center.lng] as [number, number], [center.lat, center.lng]);
  return <CityMap base="/pitstop" label="Map of the places listed below" me={me} places={places} miles={0.5} selected={selectedId} onSelect={onSelect} />;
}
