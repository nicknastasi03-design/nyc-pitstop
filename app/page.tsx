"use client";

import { BASE } from "@/lib/base";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import MotionShell from "@/components/MotionShell";
import ToolDrawing from "@/components/ToolDrawing";

const PitstopMap = dynamic(() => import("@/components/PitstopMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[340px] w-full animate-pulse rounded-xl border border-[var(--c-border)] bg-[var(--c-surface-2)]" />
  ),
});
import {
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Navigation,
  Search,
  ShieldCheck,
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
    if (label === "High Safety") return "bg-[var(--c-ok-soft)] text-[var(--c-accent)] border-[var(--c-ok)]/30";
    if (label === "Moderate") return "bg-[var(--c-warn-soft)] text-[var(--c-warn)] border-[var(--c-warn)]";
    return "bg-[var(--c-bad-soft)] text-[var(--c-bad)] border-[var(--c-bad)]";
  }

  return (
    <div className="min-h-screen overflow-x-hidden">
      <MotionShell />
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14 space-y-8">
        <section className="grid gap-8 border-b border-[var(--c-border)] pb-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div className="space-y-3">
            <div className="text-[0.8125rem] font-semibold text-[var(--c-accent)]">
              NYC Street Utility Directory
            </div>
            <h1 data-reveal-text className="dk-display text-4xl font-semibold text-[var(--c-ink)] sm:text-5xl">
              <span className="line-mask">
                <span className="reveal-item">Nearest open bathrooms</span>
              </span>
              <span className="line-mask">
                <span className="reveal-item">&amp; free Wi-Fi.</span>
              </span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[var(--c-muted)]">
              Live NYC Parks &amp; civic restrooms scored out of 10 for staffing, maintenance, and
              nearby 311 safety activity—plus LinkNYC charging kiosks.
            </p>
          </div>

          <div className="space-y-3">
            <ToolDrawing className="mb-6 hidden lg:block" />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (query.trim()) loadPitstops({ q: query.trim() });
              }}
              className="nn-field"
            >
              <Search className="ml-2.5 h-4 w-4 shrink-0 text-[var(--c-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Street, park, or subway station..."
                className="w-full bg-transparent py-2 text-sm text-[var(--c-ink)] placeholder-[var(--c-subtle)] outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                data-magnetic="0.28"
                className="shrink-0 rounded-lg nn-key px-4 py-2 text-[0.8125rem] font-semibold text-[var(--c-surface)] hover:opacity-90 disabled:opacity-60"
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
                className="inline-flex items-center gap-1 rounded-lg nn-key px-2.5 py-1 text-xs font-semibold text-[var(--c-surface)]"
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
                      ? "border-[var(--c-accent)] bg-[var(--c-surface-2)] text-[var(--c-ink)]"
                      : "border-[var(--c-border)] bg-[var(--c-surface)] text-[var(--c-muted)] hover:bg-[var(--c-surface-2)]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-[var(--c-bad)] bg-[var(--c-bad-soft)] p-4 text-sm text-[var(--c-bad)]">
            {error}
          </div>
        )}

        {data && failedFeeds.length > 0 && (
          <div
            role="status"
            className="rounded-xl border border-[var(--c-warn)] bg-[var(--c-warn-soft)] p-4 text-sm text-[var(--c-warn)]"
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
              <div className="text-xs text-[var(--c-muted)]">
                Within 1.5 km of <strong className="text-[var(--c-ink)]">{data.location.label}</strong>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {filter !== "kiosks" && !s311Down && (
                  <div className="inline-flex rounded-lg border border-[var(--c-border)] bg-[var(--c-surface)] p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setSortBy("closest")}
                      className={`rounded-md px-2.5 py-1 font-semibold ${
                        sortBy === "closest" ? "nn-key text-[var(--c-surface)]" : "text-[var(--c-muted)]"
                      }`}
                    >
                      Closest
                    </button>
                    <button
                      type="button"
                      onClick={() => setSortBy("safest")}
                      className={`rounded-md px-2.5 py-1 font-semibold ${
                        sortBy === "safest" ? "nn-key text-[var(--c-surface)]" : "text-[var(--c-muted)]"
                      }`}
                    >
                      Safest (/10)
                    </button>
                  </div>
                )}

                <div className="inline-flex rounded-lg border border-[var(--c-border)] bg-[var(--c-surface)] p-1 text-xs">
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
                        filter === tab.id ? "bg-[var(--c-graphite)] text-[var(--c-surface)]" : "text-[var(--c-muted)]"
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
                <div className="rounded-xl border border-[var(--c-border)] bg-[var(--c-surface)] p-6 text-center text-sm text-[var(--c-muted)]">
                  {restroomsDown
                    ? "Restroom data unavailable right now."
                    : "No restrooms found matching this filter right here."}
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--c-border)] bg-[var(--c-surface)] divide-y divide-[var(--c-border)] overflow-hidden">
                  {restrooms.map((r) => {
                    const isOpen = /open|operational/i.test(r.status);
                    const walkMin = Math.max(1, Math.round(r.distMeters / 80));
                    return (
                      <div
                        key={r.id}
                        onClick={() => setSelectedId(r.id)}
                        className={`flex flex-wrap items-center justify-between gap-3 p-4 cursor-pointer transition ${
                          selectedId === r.id ? "bg-[var(--c-surface-2)]" : "hover:bg-[var(--c-bg)]"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[var(--c-ink)]">{r.name}</span>
                            {!s311Down && (
                              <span
                                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[0.6875rem] font-bold ${safetyBadge(
                                  r.safetyLabel
                                )}`}
                              >
                                <ShieldCheck className="h-3 w-3" />
                                {r.safetyScore}/10 · {r.safetyLabel}
                              </span>
                            )}
                            <span
                              className={`text-[0.8125rem] font-semibold ${
                                isOpen ? "text-[var(--c-accent)]" : "text-[var(--c-warn)]"
                              }`}
                            >
                              {r.status}
                            </span>
                          </div>
                          <div className="text-xs text-[var(--c-muted)]">
                            {r.locationType} · {r.operator}
                            {!s311Down && r.safetyReasons.length > 0 && ` · ${r.safetyReasons.join(" · ")}`}
                            {r.menstrualFriendly && (
                              <span className="ml-2 inline-flex items-center gap-0.5 text-[var(--c-accent)]">
                                <CheckCircle2 className="h-3 w-3" /> Supplies
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-xs">
                          <span className="font-mono text-[var(--c-muted)]">
                            {r.distMeters}m (~{walkMin}m walk)
                          </span>
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lng}&travelmode=walking`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-bold text-[var(--c-accent)] hover:underline"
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
              <div className="rounded-xl border border-[var(--c-border)] bg-[var(--c-surface)] p-6 text-center text-sm text-[var(--c-muted)]">
                LinkNYC kiosk data unavailable right now.
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--c-border)] bg-[var(--c-surface)] divide-y divide-[var(--c-border)] overflow-hidden">
                {kiosks.map((k) => {
                  const walkMin = Math.max(1, Math.round(k.distMeters / 80));
                  return (
                    <div key={k.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--c-ink)]">
                          <Wifi className="h-3.5 w-3.5 text-[var(--c-accent)]" />
                          {k.name}
                        </div>
                        {k.crossStreets && (
                          <div className="text-xs text-[var(--c-muted)]">Near {k.crossStreets}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-xs">
                        <span className="font-mono text-[var(--c-muted)]">
                          {k.distMeters}m (~{walkMin}m walk)
                        </span>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${k.lat},${k.lng}&travelmode=walking`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-bold text-[var(--c-accent)] hover:underline"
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

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--c-border)] pt-6 text-xs text-[var(--c-muted)]">
          <span>Built by Drevic. Need a custom web app or site?</span>
          <a
            href="https://drevic.com?ref=pitstop"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[var(--c-accent)] hover:underline"
          >
            drevic.com
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </footer>
      </main>
    </div>
  );
}
