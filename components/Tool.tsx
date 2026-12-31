"use client";

import { BASE } from "@/lib/base";
import { closedNow } from "@/lib/hours";
import { steadyFetch } from "@/lib/load";
import { nice, niceAddress } from "@/lib/names";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import MotionShell from "@/components/MotionShell";
import ToolModel, { ToolLcd } from "@/components/ToolModel";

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
  hours?: string;
  season?: string;
  accessibility?: string;
  changingStations?: string;
  notes?: string;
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
  feedsOk?: { restrooms: boolean; kiosks: boolean; s311?: boolean };
}

const PRESETS = [
  { label: "Prospect Heights", lat: 40.6775, lng: -73.9685 },
  { label: "LIU / Downtown BK", lat: 40.6908, lng: -73.9806 },
  { label: "Union Square", lat: 40.7359, lng: -73.9911 },
  { label: "Times Square", lat: 40.758, lng: -73.9855 },
  { label: "Williamsburg", lat: 40.7143, lng: -73.9614 },
];

// Feet up to 1,000, then miles. 80 m is about a minute's walk.
const distance = (m: number) => {
  const ft = Math.round((m * 3.28084) / 10) * 10;
  const walk = Math.max(1, Math.round(m / 80));
  return `${ft < 1000 ? `${ft} ft` : `${(m / 1609.344).toFixed(1)} mi`} · ${walk} min walk`;
};

export default function Tool({ children }: { children?: ReactNode }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"restrooms" | "open" | "kiosks">("restrooms");
  const [sortBy, setSortBy] = useState<"closest" | "safest">("closest");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PitstopData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const errorBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) errorBox.current?.scrollIntoView({ block: "nearest" }); // on a phone it can sit just below the screen
  }, [error]);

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

        const res = await steadyFetch(`${BASE}/api/pitstop?${params.toString()}`, {
          signal: controller.signal,
        });
        const json = await res.json();
        if (res.status === 404) setData(null); // not found: don't leave the last place's list up
        if (!res.ok) throw new Error(json.error || "Failed to load pitstops");
        const first = json as PitstopData;
        setData(first);
        setLoading(false);

        // Restrooms are on screen. The 311 scores are slower, so they follow.
        const more = new URLSearchParams({
          lat: String(first.location.lat),
          lng: String(first.location.lng),
          label: first.location.label,
          safety: "1",
        });
        const full: PitstopData | null = await fetch(`${BASE}/api/pitstop?${more}`, { signal: controller.signal })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        if (controller.signal.aborted) return;
        setData(
          full?.feedsOk?.s311 && full.feedsOk.restrooms
            ? full
            : { ...first, feedsOk: first.feedsOk && { ...first.feedsOk, s311: false } }
        );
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
  const scored = data?.feedsOk?.s311 === true;
  const failedFeeds = [
    restroomsDown && "public restrooms",
    kiosksDown && "LinkNYC kiosks",
    s311Down && "311 safety signal",
  ].filter(Boolean) as string[];

  // What the card and the map say: the city's status, unless the listed hours say the doors are shut.
  const statusNow = (r: Restroom) => (r.status === "Operational" && closedNow(r.hours || "") ? "Closed now" : r.status);
  const shut = (data?.restrooms || []).filter((r) => statusNow(r) !== "Operational").length;

  const restrooms = [...(data?.restrooms || [])]
    .filter((r) => (filter === "open" ? statusNow(r) === "Operational" : true))
    .sort((a, b) =>
      sortBy === "safest" && scored ? b.safetyScore - a.safetyScore || a.distMeters - b.distMeters : a.distMeters - b.distMeters
    );
  // The city files kiosk addresses in capitals.
  const kiosks = (data?.kiosks || []).map((k) => ({ ...k, name: k.name === "LinkNYC Kiosk" ? "LinkNYC kiosk" : nice(k.name), crossStreets: nice(k.crossStreets) }));

  function safetyBadge(label: Restroom["safetyLabel"]) {
    if (label === "High Safety") return "bg-[var(--c-ok-soft)] text-[var(--c-accent)] border-[var(--c-ok)]/30";
    return "bg-[var(--c-surface-2)] text-[var(--c-muted)] border-[var(--c-border)]";
  }

  return (
    <div className="min-h-screen overflow-x-hidden">
      <MotionShell />
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14 space-y-8">
        <section className="nn-hero">
          <div className="space-y-3">
            <div className="text-[0.8125rem] font-semibold text-[var(--c-accent)]">
              Restrooms and LinkNYC from NYC Open Data
            </div>
            <h1 data-reveal-text className="dk-display text-4xl font-semibold text-[var(--c-ink)] sm:text-5xl">
              <span className="line-mask">
                <span className="reveal-item">Public bathrooms near you in NYC</span>
              </span>{" "}
              <span className="line-mask">
                <span className="reveal-item">&amp; free Wi-Fi.</span>
              </span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[var(--c-muted)]">
              Find the closest restroom and its listed hours, plus LinkNYC kiosks for free Wi-Fi and
              phone charging. Most park restrooms are open 8 a.m. to 4 p.m., later in some seasons.
              NYC Now is not the city or the MTA.
            </p>
          </div>

          <ToolModel slug="pitstop" />
          <div className="nn-deck">
            <ToolLcd label={data ? niceAddress(data.location.label) : undefined} value={data && data.feedsOk?.restrooms !== false ? data.restrooms.length : loading ? "Checking" : data ? "Not available" : "Where are you?"} note={data && data.feedsOk?.restrooms !== false ? `restrooms within 0.9 miles${shut ? `, ${shut} closed now` : ""}` : loading ? "Finding what is near you" : data ? "The restroom list didn't load. Try again." : "Search a street, park or station"} busy={loading} />
            <div className="nn-ctl">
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
                  if (!navigator.geolocation) return setError("Location isn't available here. Type a place above.");
                  navigator.geolocation.getCurrentPosition((pos) => {
                    loadPitstops({
                      lat: pos.coords.latitude,
                      lng: pos.coords.longitude,
                      label: "My current location",
                    });
                  }, () => setError("Couldn't get your location. Allow it in your browser, or type a place above."), { timeout: 10000, maximumAge: 60000 });
                }}
                className="nn-k"
              >
                <Navigation className="h-3 w-3" />
                GPS
              </button>
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => loadPitstops(p)}
                  className={`nn-k ${
                    data?.location.label === p.label
                      ? "is-on"
                      : ""
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            </div>
          </div>
        </section>

        {error && (
          <div ref={errorBox} role="alert" className="nn-note bg-[var(--c-bad-soft)] p-4 text-sm text-[var(--c-bad)]">
            {error}
          </div>
        )}

        {data && failedFeeds.length > 0 && (
          <div
            role="status"
            className="nn-note bg-[var(--c-warn-soft)] p-4 text-sm text-[var(--c-warn)]"
          >
            Some city data didn&apos;t load ({failedFeeds.join(", ")}). Try again in a minute.
          </div>
        )}

        {data && (
          <section aria-live="polite" aria-busy={loading} className="space-y-4">
            <PitstopMap
              center={{ lat: data.location.lat, lng: data.location.lng }}
              items={filter === "kiosks" ? kiosks : restrooms.map((r) => ({ ...r, status: statusNow(r), safetyScore: scored ? r.safetyScore : undefined }))}
              selectedId={selectedId}
              onSelect={(id) => setSelectedId(id)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[var(--c-muted)]">
                Within 0.9 miles of <strong className="text-[var(--c-ink)]">{niceAddress(data.location.label)}</strong>
                {data.feedsOk && data.feedsOk.s311 === undefined && " · adding safety scores"}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {filter !== "kiosks" && scored && (
                  <div className="nn-keys justify-self-start">
                    <button
                      type="button"
                      onClick={() => setSortBy("closest")}
                      className={`nn-k ${
                        sortBy === "closest" ? "is-on" : ""
                      }`}
                    >
                      Closest
                    </button>
                    <button
                      type="button"
                      onClick={() => setSortBy("safest")}
                      className={`nn-k ${
                        sortBy === "safest" ? "is-on" : ""
                      }`}
                    >
                      Safest
                    </button>
                  </div>
                )}

                <div className="nn-keys justify-self-start">
                  {[
                    { id: "restrooms" as const, label: `Restrooms (${restroomsDown ? "n/a" : data.restrooms.length})` },
                    { id: "open" as const, label: "In service only" },
                    { id: "kiosks" as const, label: `LinkNYC (${kiosksDown ? "n/a" : kiosks.length})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilter(tab.id)}
                      className={`nn-k ${
                        filter === tab.id ? "is-on" : ""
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
                <div className="nn-sheet text-center text-sm text-[var(--c-muted)]">
                  {restroomsDown
                    ? "Restroom data unavailable right now."
                    : "No restrooms found matching this filter right here."}
                </div>
              ) : (
                <div className="nn-sheet divide-y divide-[var(--c-border)]">
                  {restrooms.map((r) => {
                    const status = statusNow(r);
                    return (
                      <div
                        key={r.id}
                        onClick={() => setSelectedId(r.id)}
                        className={`flex flex-wrap items-center justify-between gap-3 p-4 cursor-pointer transition ${
                          selectedId === r.id ? "bg-[var(--c-surface-2)]" : "hover:bg-[var(--c-bg)]"
                        }`}
                      >
                        <div className="min-w-0 flex-1 basis-64 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[var(--c-ink)]">{r.name}</span>
                            {scored && (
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
                                status === "Operational" ? "text-[var(--c-accent)]" : status === "Closed now" ? "text-[var(--c-muted)]" : "text-[var(--c-warn)]"
                              }`}
                            >
                              {status}
                            </span>
                          </div>
                          <div className="text-xs text-[var(--c-muted)]">
                            {r.locationType} · {r.operator}
                            {scored && r.safetyReasons.length > 0 && ` · ${r.safetyReasons.join(" · ")}`}
                            {r.menstrualFriendly && (
                              <span className="ml-2 inline-flex items-center gap-0.5 text-[var(--c-accent)]">
                                <CheckCircle2 className="h-3 w-3" /> Supplies
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[var(--c-ink)]">
                            <span className="font-semibold">Listed hours:</span>{" "}
                            {r.hours ? r.hours.replace(/\s*\n\s*/g, " · ").replace(/\t/g, " ") : "not listed"}
                          </div>
                          {(r.accessibility || r.season || r.changingStations || r.notes) && (
                            <div className="text-xs text-[var(--c-muted)]">
                              {[
                                r.accessibility,
                                r.season,
                                r.changingStations?.startsWith("Yes") && `Changing station: ${r.changingStations}`,
                                r.notes,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-4 text-xs">
                          <span className="font-mono text-[var(--c-muted)]">
                            {distance(r.distMeters)}
                          </span>
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lng}&travelmode=walking`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-11 items-center px-2 font-bold text-[var(--c-accent)] hover:underline"
                          >
                            Walk →
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : kiosksDown || kiosks.length === 0 ? (
              <div className="nn-sheet text-center text-sm text-[var(--c-muted)]">
                {kiosksDown ? "LinkNYC kiosk data unavailable right now." : "No live LinkNYC kiosks listed right here."}
              </div>
            ) : (
              <div className="nn-sheet divide-y divide-[var(--c-border)]">
                {kiosks.map((k) => {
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
                          {distance(k.distMeters)}
                        </span>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${k.lat},${k.lng}&travelmode=walking`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-11 items-center px-2 font-bold text-[var(--c-accent)] hover:underline"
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

        {children}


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
