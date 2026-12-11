"use client";

import { BASE } from "@/lib/base";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import MotionShell from "@/components/MotionShell";

const PitstopMap = dynamic(() => import("@/components/PitstopMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[340px] w-full animate-pulse rounded-xl border border-[#cdd9d6] bg-[#e6efec]" />
  ),
});
import {
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  Search,
  ShieldCheck,
  TrainFront,
  Wifi,
} from "lucide-react";

interface Restroom {
  id: string;
  kind: "restroom";
  name: string;
  locationType: string;
  operator: string;
  status: string;
  menstrualFriendly: boolean;
  lat: number;
  lng: number;
  distMeters: number;
  nearby311Count: number;
  safetyScore: number;
  safetyLabel: "High Safety" | "Moderate" | "Use Caution";
  safetyReasons: string[];
}

interface Kiosk {
  id: string;
  kind: "kiosk";
  name: string;
  crossStreets: string;
  kioskType: string;
  borough: string;
  lat: number;
  lng: number;
  distMeters: number;
}

interface PitstopData {
  location: { label: string; lat: number; lng: number };
  restrooms: Restroom[];
  kiosks: Kiosk[];
  feedsOk?: { restrooms: boolean; kiosks: boolean; s311: boolean };
}

const PRESETS = [
  { label: "Prospect Heights", lat: 40.6775, lng: -73.9685 },
  { label: "LIU / Downtown BK", lat: 40.6908, lng: -73.9806 },
  { label: "Union Square", lat: 40.7359, lng: -73.9911 },
  { label: "Times Square", lat: 40.758, lng: -73.9855 },
  { label: "Williamsburg", lat: 40.7143, lng: -73.9614 },
];

export default function Home() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"restrooms" | "open" | "kiosks">("restrooms");
  const [sortBy, setSortBy] = useState<"closest" | "safest">("closest");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PitstopData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadPitstops = useCallback(
    async (opts: { q?: string; lat?: number; lng?: number; label?: string }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (opts.q) params.set("q", opts.q);
        if (opts.lat !== undefined && opts.lng !== undefined) {
          params.set("lat", String(opts.lat));
          params.set("lng", String(opts.lng));
        }
        if (opts.label) params.set("label", opts.label);

        const res = await fetch(`${BASE}/api/pitstop?${params.toString()}`, {
          signal: controller.signal,
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load pitstops");
        setData(json as PitstopData);
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (abortRef.current === controller) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const t = setTimeout(() => loadPitstops(PRESETS[0]), 0);
    return () => clearTimeout(t);
  }, [loadPitstops]);

  const restroomsDown = data?.feedsOk?.restrooms === false;
  const kiosksDown = data?.feedsOk?.kiosks === false;
  const s311Down = data?.feedsOk?.s311 === false;
  const failedFeeds = [
    restroomsDown && "public restrooms",
    kiosksDown && "LinkNYC kiosks",
    s311Down && "311 safety signal",
  ].filter(Boolean) as string[];

  const restrooms = [...(data?.restrooms || [])]
    .filter((r) => (filter === "open" ? r.status.toLowerCase().includes("open") : true))
    .sort((a, b) =>
      sortBy === "safest" && !s311Down ? b.safetyScore - a.safetyScore || a.distMeters - b.distMeters : a.distMeters - b.distMeters
    );
  const kiosks = data?.kiosks || [];

  function safetyBadge(label: Restroom["safetyLabel"]) {
    if (label === "High Safety") return "bg-emerald-50 text-[#0f766e] border-emerald-300";
    if (label === "Moderate") return "bg-amber-50 text-amber-800 border-amber-300";
    return "bg-rose-50 text-rose-800 border-rose-300";
  }

  return (
    <div className="min-h-screen overflow-x-hidden">
      <MotionShell />
      <header className="sticky top-0 z-30 border-b border-[#cdd9d6] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="dk-display text-lg sm:text-xl font-bold text-[#132220] whitespace-nowrap">NYC Pitstop</span>
            <span className="hidden sm:inline font-mono text-[11px] uppercase tracking-widest text-[#0f766e]">
              pitstop.nycsubway.app
            </span>
          </div>

          <nav className="flex shrink-0 items-center gap-2.5 sm:gap-3 text-xs font-medium text-[#526663]">
            <a href="https://nycsubway.app" className="inline-flex items-center gap-1 hover:underline">
              <TrainFront className="h-3.5 w-3.5 text-[#0f766e]" />
              Subway
            </a>
            <a href="https://food.nycsubway.app" className="hidden sm:inline hover:underline">
              FoodSafe
            </a>
            <a
              href="https://www.checkmyblock.me"
              className="inline-flex items-center gap-1 font-semibold text-[#132220] hover:underline"
            >
              <MapPin className="h-3.5 w-3.5 text-[#0f766e]" />
              CheckMyBlock
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14 space-y-8">
        <section className="grid gap-8 border-b border-[#cdd9d6] pb-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div className="space-y-3">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
              NYC Street Utility Directory
            </div>
            <h1 data-reveal-text className="dk-display text-4xl font-semibold text-[#132220] sm:text-5xl">
              <span className="line-mask">
                <span className="reveal-item">Nearest open bathrooms</span>
              </span>
              <span className="line-mask">
                <span className="reveal-item">&amp; free Wi-Fi.</span>
              </span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[#526663]">
              Live NYC Parks &amp; civic restrooms scored out of 10 for staffing, maintenance, and
              nearby 311 safety activity—plus LinkNYC charging kiosks.
            </p>
          </div>

          <div className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (query.trim()) loadPitstops({ q: query.trim() });
              }}
              className="flex items-center gap-2 rounded-xl border border-[#cdd9d6] bg-white p-1.5 shadow-sm"
            >
              <Search className="ml-2.5 h-4 w-4 shrink-0 text-[#526663]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Street, park, or subway station..."
                className="w-full bg-transparent py-2 text-sm text-[#132220] placeholder-[#768a87] outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                data-magnetic="0.28"
                className="shrink-0 rounded-lg bg-[#0f766e] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:opacity-90 disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Find"}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (!navigator.geolocation) return;
                  navigator.geolocation.getCurrentPosition((pos) => {
                    loadPitstops({
                      lat: pos.coords.latitude,
                      lng: pos.coords.longitude,
                      label: "My Current Location",
                    });
                  });
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0f766e] px-2.5 py-1 text-xs font-semibold text-white"
              >
                <Navigation className="h-3 w-3" />
                GPS
              </button>
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => loadPitstops(p)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                    data?.location.label === p.label
                      ? "border-[#0f766e] bg-[#e6efec] text-[#132220]"
                      : "border-[#cdd9d6] bg-white text-[#526663] hover:bg-[#e6efec]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </div>
        )}

        {data && failedFeeds.length > 0 && (
          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
          >
            Some city data didn&apos;t load ({failedFeeds.join(", ")}). Try again in a minute.
          </div>
        )}

        {data && (
          <section aria-live="polite" aria-busy={loading} className="space-y-4">
            <PitstopMap
              center={{ lat: data.location.lat, lng: data.location.lng }}
              items={filter === "kiosks" ? kiosks : restrooms}
              selectedId={selectedId}
              onSelect={(id) => setSelectedId(id)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[#526663]">
                Within 1.5 km of <strong className="text-[#132220]">{data.location.label}</strong>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {filter !== "kiosks" && !s311Down && (
                  <div className="inline-flex rounded-lg border border-[#cdd9d6] bg-white p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setSortBy("closest")}
                      className={`rounded-md px-2.5 py-1 font-semibold ${
                        sortBy === "closest" ? "bg-[#0f766e] text-white" : "text-[#526663]"
                      }`}
                    >
                      Closest
                    </button>
                    <button
                      type="button"
                      onClick={() => setSortBy("safest")}
                      className={`rounded-md px-2.5 py-1 font-semibold ${
                        sortBy === "safest" ? "bg-[#0f766e] text-white" : "text-[#526663]"
                      }`}
                    >
                      Safest (/10)
                    </button>
                  </div>
                )}

                <div className="inline-flex rounded-lg border border-[#cdd9d6] bg-white p-1 text-xs">
                  {[
                    { id: "restrooms" as const, label: `Restrooms (${restroomsDown ? "n/a" : data.restrooms.length})` },
                    { id: "open" as const, label: "Open Only" },
                    { id: "kiosks" as const, label: `LinkNYC (${kiosksDown ? "n/a" : kiosks.length})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilter(tab.id)}
                      className={`rounded-md px-3 py-1 font-semibold ${
                        filter === tab.id ? "bg-[#132220] text-white" : "text-[#526663]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filter !== "kiosks" ? (
              restrooms.length === 0 ? (
                <div className="rounded-xl border border-[#cdd9d6] bg-white p-6 text-center text-sm text-[#526663]">
                  {restroomsDown
                    ? "Restroom data unavailable right now."
                    : "No restrooms found matching this filter right here."}
                </div>
              ) : (
                <div className="rounded-xl border border-[#cdd9d6] bg-white divide-y divide-[#cdd9d6] overflow-hidden">
                  {restrooms.map((r) => {
                    const isOpen = r.status.toLowerCase().includes("open");
                    const walkMin = Math.max(1, Math.round(r.distMeters / 80));
                    return (
                      <div
                        key={r.id}
                        onClick={() => setSelectedId(r.id)}
                        className={`flex flex-wrap items-center justify-between gap-3 p-4 cursor-pointer transition ${
                          selectedId === r.id ? "bg-[#e6efec]" : "hover:bg-[#f4f7f6]"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[#132220]">{r.name}</span>
                            {!s311Down && (
                              <span
                                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${safetyBadge(
                                  r.safetyLabel
                                )}`}
                              >
                                <ShieldCheck className="h-3 w-3" />
                                {r.safetyScore}/10 · {r.safetyLabel}
                              </span>
                            )}
                            <span
                              className={`font-mono text-[10px] font-bold uppercase ${
                                isOpen ? "text-[#0f766e]" : "text-amber-700"
                              }`}
                            >
                              {r.status}
                            </span>
                          </div>
                          <div className="text-xs text-[#526663]">
                            {r.locationType} · {r.operator}
                            {!s311Down && r.safetyReasons.length > 0 && ` · ${r.safetyReasons.join(" · ")}`}
                            {r.menstrualFriendly && (
                              <span className="ml-2 inline-flex items-center gap-0.5 text-[#0f766e]">
                                <CheckCircle2 className="h-3 w-3" /> Supplies
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-xs">
                          <span className="font-mono text-[#526663]">
                            {r.distMeters}m (~{walkMin}m walk)
                          </span>
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lng}&travelmode=walking`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-bold text-[#0f766e] hover:underline"
                          >
                            Walk →
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : kiosksDown ? (
              <div className="rounded-xl border border-[#cdd9d6] bg-white p-6 text-center text-sm text-[#526663]">
                LinkNYC kiosk data unavailable right now.
              </div>
            ) : (
              <div className="rounded-xl border border-[#cdd9d6] bg-white divide-y divide-[#cdd9d6] overflow-hidden">
                {kiosks.map((k) => {
                  const walkMin = Math.max(1, Math.round(k.distMeters / 80));
                  return (
                    <div key={k.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-[#132220]">
                          <Wifi className="h-3.5 w-3.5 text-[#0f766e]" />
                          {k.name}
                        </div>
                        {k.crossStreets && (
                          <div className="text-xs text-[#526663]">Near {k.crossStreets}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-xs">
                        <span className="font-mono text-[#526663]">
                          {k.distMeters}m (~{walkMin}m walk)
                        </span>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${k.lat},${k.lng}&travelmode=walking`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-bold text-[#0f766e] hover:underline"
                        >
                          Walk →
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-2 border-t border-[#cdd9d6] pt-6 text-xs text-[#526663]">
          <span>Built by Drevic — Need a custom web app or site?</span>
          <a
            href="https://drevic.com?ref=pitstop"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#0f766e] hover:underline"
          >
            drevic.com
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </footer>
      </main>
    </div>
  );
}
