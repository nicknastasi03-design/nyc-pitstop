"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  Bath,
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  Search,
  TrainFront,
  Utensils,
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
  feedStatuses: { name: string; ok: boolean; count: number }[];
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
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PitstopData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPitstops = useCallback(
    async (opts: { q?: string; lat?: number; lng?: number; label?: string }) => {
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

        const res = await fetch(`/api/pitstop?${params.toString()}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load pitstops");
        setData(json as PitstopData);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadPitstops(PRESETS[0]);
  }, [loadPitstops]);

  const restrooms = (data?.restrooms || []).filter((r) =>
    filter === "open" ? r.status.toLowerCase().includes("open") : true
  );
  const kiosks = data?.kiosks || [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* NYC Toolkit Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-400 text-slate-950">
              <Bath className="h-4 w-4" />
            </div>
            <div>
              <span className="font-semibold tracking-tight text-white">NYC Pitstop</span>
              <span className="ml-1.5 rounded bg-sky-400/15 px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
                pitstop.nycsubway.app
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-1.5 text-xs">
            <a
              href="https://nycsubway.app"
              className="inline-flex items-center gap-1 rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1 text-slate-300 hover:border-slate-600"
            >
              <TrainFront className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">Subway</span>
            </a>
            <a
              href="https://food.nycsubway.app"
              className="inline-flex items-center gap-1 rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1 text-slate-300 hover:border-slate-600"
            >
              <Utensils className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">FoodSafe</span>
            </a>
            <a
              href="https://www.checkmyblock.me"
              className="inline-flex items-center gap-1 rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1 text-slate-300 hover:border-slate-600"
            >
              <MapPin className="h-3.5 w-3.5 text-rose-400" />
              <span className="hidden sm:inline">CheckMyBlock</span>
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pb-20 pt-8 space-y-6">
        <section className="space-y-3">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
            Nearest <span className="text-sky-400">open bathrooms</span> &amp; free Wi-Fi.
          </h1>
          <p className="text-sm text-slate-400">
            Live NYC Parks &amp; civic restrooms + LinkNYC charging kiosks within walking distance.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim()) loadPitstops({ q: query.trim() });
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter NYC street, park, or subway station..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-sky-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-300 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : "Find Nearby"}
            </button>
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
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-400/10 px-4 py-2.5 text-xs font-semibold text-sky-300 hover:bg-sky-400/20"
            >
              <Navigation className="h-3.5 w-3.5" />
              Near Me (GPS)
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => loadPitstops(p)}
                className={`rounded-full border px-3 py-1 text-xs transition ${
                  data?.location.label === p.label
                    ? "border-sky-400 bg-sky-400/15 text-sky-300"
                    : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </div>
        )}

        {data && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-400">
                Showing within 1.5 km of{" "}
                <span className="font-semibold text-white">{data.location.label}</span>
              </div>
              <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs">
                {[
                  { id: "restrooms" as const, label: `All Restrooms (${data.restrooms.length})` },
                  { id: "open" as const, label: "Open Only" },
                  { id: "kiosks" as const, label: `LinkNYC Wi-Fi (${kiosks.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-lg px-3 py-1 font-medium transition ${
                      filter === tab.id ? "bg-slate-800 text-white" : "text-slate-400"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filter !== "kiosks" ? (
              restrooms.length === 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-sm text-slate-400">
                  No restrooms found matching this filter right here. Try &ldquo;All Restrooms&rdquo; or another area.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {restrooms.map((r) => {
                    const isOpen = r.status.toLowerCase().includes("open");
                    const walkMin = Math.max(1, Math.round(r.distMeters / 80));
                    return (
                      <div
                        key={r.id}
                        className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h2 className="text-sm font-semibold text-white">{r.name}</h2>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                isOpen
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : "bg-amber-500/15 text-amber-300"
                              }`}
                            >
                              {r.status}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-400">
                            {r.locationType} • {r.operator}
                          </p>
                        </div>

                        <div className="flex items-center justify-between border-t border-slate-800 pt-2.5 text-xs">
                          <span className="text-slate-300">
                            {r.distMeters}m (~{walkMin} min walk)
                            {r.menstrualFriendly && (
                              <span className="ml-2 inline-flex items-center gap-0.5 text-sky-300">
                                <CheckCircle2 className="h-3 w-3" /> Supplies
                              </span>
                            )}
                          </span>
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lng}&travelmode=walking`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-sky-400 hover:underline"
                          >
                            Walk →
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {kiosks.map((k) => {
                  const walkMin = Math.max(1, Math.round(k.distMeters / 80));
                  return (
                    <div
                      key={k.id}
                      className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
                            <Wifi className="h-4 w-4 text-sky-400 shrink-0" />
                            {k.name}
                          </h2>
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                            Live Wi-Fi
                          </span>
                        </div>
                        {k.crossStreets && (
                          <p className="mt-1 text-xs text-slate-400">Near {k.crossStreets}</p>
                        )}
                      </div>
                      <div className="flex items-center justify-between border-t border-slate-800 pt-2.5 text-xs">
                        <span className="text-slate-300">
                          {k.distMeters}m (~{walkMin} min walk)
                        </span>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${k.lat},${k.lng}&travelmode=walking`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-sky-400 hover:underline"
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
      </main>
    </div>
  );
}
