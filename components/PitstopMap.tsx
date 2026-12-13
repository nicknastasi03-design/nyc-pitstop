"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface MapItem {
  id: string;
  kind: "restroom" | "kiosk";
  name: string;
  lat: number;
  lng: number;
  distMeters: number;
  status?: string;
  safetyScore?: number;
  safetyLabel?: string;
  crossStreets?: string;
}

export default function PitstopMap({
  center,
  items,
  selectedId,
  onSelect,
}: {
  center: { lat: number; lng: number };
  items: MapItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: 15,
      zoomControl: true,
    });
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "&copy; Esri, HERE, Garmin &middot; &copy; OpenStreetMap",
        maxZoom: 19,
        maxNativeZoom: 16,
      }
    ).addTo(map);
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
      {
        maxZoom: 19,
        maxNativeZoom: 16,
        opacity: 0.9,
      }
    ).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    mapRef.current?.flyTo([center.lat, center.lng], 15, { duration: 0.6 });
  }, [center.lat, center.lng]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    // User/Search Center pin
    L.circleMarker([center.lat, center.lng], {
      radius: 7,
      color: "#f7f7f5",
      weight: 2.5,
      fillColor: "#17191a",
      fillOpacity: 1,
    })
      .bindTooltip("Search center")
      .addTo(layer);

    items.forEach((item) => {
      const isSelected = item.id === selectedId;
      const fill =
        item.kind === "kiosk"
          ? "#2e3132"
          : (item.safetyScore || 0) >= 8
          ? "#23a77c"
          : (item.safetyScore || 0) >= 6
          ? "#c98a1b"
          : "#a3281f";

      const marker = L.circleMarker([item.lat, item.lng], {
        radius: isSelected ? 10 : 7,
        color: isSelected ? "#17191a" : "#f7f7f5",
        weight: isSelected ? 2.5 : 1.5,
        fillColor: fill,
        fillOpacity: 0.95,
      });

      marker.on("click", () => onSelect(item.id));
      marker.bindPopup(
        `<div style="font-family:var(--font-body),sans-serif;font-size:12px;min-width:170px">
          <div style="font-weight:700;color:var(--c-ink)">${item.name}</div>
          <div style="color:var(--c-muted);margin-top:2px">${
            item.kind === "restroom"
              ? `Safety: <b>${item.safetyScore}/10</b> (${item.status})`
              : `LinkNYC Wi-Fi${item.crossStreets ? ` • ${item.crossStreets}` : ""}`
          }</div>
          <a href="https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}&travelmode=walking" target="_blank" rel="noreferrer" style="display:inline-block;margin-top:6px;font-weight:700;color:var(--c-accent)">Walk (${item.distMeters}m) →</a>
        </div>`
      );
      marker.addTo(layer);
      if (isSelected) {
        map.flyTo([item.lat, item.lng], 16, { duration: 0.5 });
        marker.openPopup();
      }
    });
  }, [items, selectedId, center.lat, center.lng, onSelect]);

  return (
    <div
      ref={containerRef}
      className="h-[340px] w-full rounded-xl border border-[var(--c-border)] overflow-hidden"
    />
  );
}
