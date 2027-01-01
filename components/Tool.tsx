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
    <div className="h-[420px] w-full bg-[var(--c-accent-soft)]" />
  ),
});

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
const far = (m: number) => {
  const ft = Math.round((m * 3.28084) / 10) * 10;
  return ft < 1000 ? `${ft} ft` : `${(m / 1609.344).toFixed(1)} mi`;
};
const walk = (m: number) => Math.max(1, Math.round(m / 80));
const directions = (p: { lat: number; lng: number }) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=walking`;

/** One place on the ruled sheet: what and where on the left, the walk in big figures on the right. */
function Row({ name, meters, lat, lng, chosen, onPick, children }: { name: string; meters: number; lat: number; lng: number; chosen?: boolean; onPick?: () => void; children?: ReactNode }) {
  return (
    <li className={`grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-t border-[var(--c-border)] py-4 first:border-t-0 ${chosen ? "border-l-8 border-l-[var(--c-accent)] pl-3" : ""}`}>
      <h3 className="text-[1.375rem] leading-tight [font-stretch:84%]">
        {onPick ? (
          <button type="button" onClick={onPick} aria-pressed={chosen} title="Show on the map" className="min-h-11 cursor-pointer text-left underline decoration-[var(--c)] decoration-[3px] underline-offset-4">{name}</button>
        ) : name}
      </h3>
      <div className="text-right tabular-nums">
        <p className="text-[2rem] leading-none font-extrabold [font-stretch:76%]">{walk(meters)} min</p>
        <p className="mt-1 text-[0.875rem] text-[var(--c-muted)]">walk, {far(meters)}</p>
      </div>
      <div className="col-span-2 min-w-0 space-y-1 break-words text-[0.9375rem] leading-snug">
        {children}
        <a href={directions({ lat, lng })} target="_blank" rel="noreferrer" className="nn-k mt-2! w-fit" aria-label={`Walking directions to ${name}`}>Walking directions</a>
      </div>
    </li>
  );
}

export default function Tool({ children }: { children?: ReactNode }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"restrooms" | "open" | "kiosks">("restrooms");
  const [sortBy, setSortBy] = useState<"closest" | "safest">("closest");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PitstopData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const answer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The keys can be scrolled past the answer on a phone, so bring a problem into view.
    if (error) answer.current?.querySelector(".nn-lcd")?.scrollIntoView({ block: "nearest" });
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

  // The answer: the closest place that is in service, for whatever is being shown.
  const showKiosks = filter === "kiosks";
  const listDown = showKiosks ? kiosksDown : restroomsDown;
  const byDistance = [...(data?.restrooms || [])].sort((a, b) => a.distMeters - b.distMeters);
  const nearest = showKiosks ? kiosks[0] : byDistance.find((r) => statusNow(r) === "Operational");
  const area = !data ? "" : data.location.label === "My current location" ? "you" : niceAddress(data.location.label);
  const within = `${data?.restrooms.length ?? 0} restrooms within 0.9 miles of ${area}${shut ? `, ${shut} closed now` : ""}`;
  const count = showKiosks ? `${kiosks.length} LinkNYC kiosks near ${area}` : within;

  let value: string, note: string, label: string | undefined;
  if (error) {
    value = /location/i.test(error) ? "No location." : "No answer.";
    note = error;
    label = data ? `Still showing places near ${area} below` : undefined;
  } else if (!data) {
    value = loading ? "Checking" : "Where are you?";
    note = loading ? "Finding what is near you" : "Search a street, park or station";
  } else if (listDown) {
    value = "Not available";
    note = `The ${showKiosks ? "kiosk" : "restroom"} list didn't load. Try again.`;
    label = area;
  } else if (nearest) {
    value = `${walk(nearest.distMeters)} min`;
    note = `walk to ${nearest.name}${showKiosks ? " (LinkNYC Wi-Fi)" : ""}, ${far(nearest.distMeters)}`;
    label = showKiosks ? count : `Nearest in service. ${within}`;
  } else {
    value = showKiosks || !byDistance.length ? "None" : "Closed";
    note = showKiosks ? "No live LinkNYC kiosks listed right here." : byDistance.length ? "No restroom close by is in service right now" : "No restrooms listed within 0.9 miles";
    label = showKiosks ? area : within;
  }

  const useLocation = () => {
    if (!navigator.geolocation) return setError("Location isn't available here. Type a place above.");
    navigator.geolocation.getCurrentPosition((pos) => {
      loadPitstops({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: "My current location" });
    }, () => setError("Couldn't get your location. Allow it in your browser, or type a place above."), { timeout: 10000, maximumAge: 60000 });
  };

  return (
    <div className="min-h-screen">
      <MotionShell />
      <main className="mx-auto max-w-5xl px-4 pb-24 sm:px-6">
        <section className="nn-hero">
          <div>
            <h1>Public bathrooms near you in NYC &amp; free Wi-Fi.</h1>
            <p>
              Find the closest restroom and its listed hours, plus LinkNYC kiosks for free Wi-Fi and
              phone charging. Most park restrooms are open 8 a.m. to 4 p.m., later in some seasons.
              NYC Now is not the city or the MTA.
            </p>
          </div>

          <ToolModel slug="pitstop" />
          <div className="nn-deck" ref={answer}>
            <ToolLcd
              label={label}
              value={value}
              note={note}
              busy={loading}
              // The place itself, never where the person is or how far they are from it.
              share={error || listDown || !nearest ? null : { slug: "pitstop", title: showKiosks ? "Free Wi-Fi and phone charging" : "Public restroom", answer: nearest.name, notes: [showKiosks ? "A LinkNYC kiosk listed as live by the city." : "Listed as in service when this was checked. Hours can change, so check before a long walk."] }}
            />
            <div className="nn-ctl">
              {error && <p role="alert" className="sr-only">{error}</p>}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (query.trim()) loadPitstops({ q: query.trim() });
                }}
                className="nn-field"
              >
                <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Street, park or station" aria-label="Street, park or subway station" enterKeyHint="search" />
                <button type="submit" disabled={loading} className="nn-key">Find</button>
              </form>

              <div className="nn-keys is-grid grid-cols-2! sm:grid-cols-3!" role="group" aria-label="Places">
                <button type="button" onClick={useLocation} aria-pressed={data?.location.label === "My current location"} className="nn-k">My location</button>
                {PRESETS.map((p) => (
                  <button key={p.label} type="button" onClick={() => loadPitstops(p)} aria-pressed={data?.location.label === p.label} className="nn-k">
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {data && failedFeeds.length > 0 && (
          <p role="status" className="nn-note mb-6 bg-[var(--c-warn-soft)] p-4 text-base text-[var(--c-warn)]">
            Some city data didn&apos;t load ({failedFeeds.join(", ")}). Try again in a minute.
          </p>
        )}

        {data && (
          <section aria-label="Places near you" aria-live="polite" aria-busy={loading} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <div className="nn-keys is-grid w-full sm:w-auto sm:min-w-[28rem]" role="group" aria-label="Show">
                {[
                  { id: "restrooms" as const, label: `Restrooms (${restroomsDown ? "n/a" : data.restrooms.length})` },
                  { id: "open" as const, label: "In service only" },
                  { id: "kiosks" as const, label: `LinkNYC (${kiosksDown ? "n/a" : kiosks.length})` },
                ].map((tab) => (
                  <button key={tab.id} type="button" onClick={() => setFilter(tab.id)} aria-pressed={filter === tab.id} className="nn-k px-1!">
                    {tab.label}
                  </button>
                ))}
              </div>
              {filter !== "kiosks" && scored && (
                <div className="nn-keys w-full items-center sm:w-80" role="group" aria-label="Sort">
                  <span aria-hidden="true" className="mr-2 text-base font-bold">Sort by</span>
                  <button type="button" onClick={() => setSortBy("closest")} aria-pressed={sortBy === "closest"} className="nn-k flex-1">Closest</button>
                  <button type="button" onClick={() => setSortBy("safest")} aria-pressed={sortBy === "safest"} className="nn-k flex-1">Safest</button>
                </div>
              )}
            </div>

            <div className="-mx-4 sm:mx-0">
              <PitstopMap
                center={{ lat: data.location.lat, lng: data.location.lng }}
                items={filter === "kiosks" ? kiosks : restrooms.map((r) => ({ ...r, status: statusNow(r), safetyScore: scored ? r.safetyScore : undefined }))}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            </div>
            <ul aria-label="Map key" className="flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem] font-semibold">
              <li className="flex items-center gap-2"><i aria-hidden="true" className="size-4 rounded-full border-2 border-[var(--c-ink)] bg-[var(--c)]" />{filter === "kiosks" ? "LinkNYC kiosk" : "In service"}</li>
              {filter !== "kiosks" && filter !== "open" && <li className="flex items-center gap-2"><i aria-hidden="true" className="size-4 rounded-full border-[3px] border-[var(--c-accent)]" />Closed or out of service</li>}
              <li className="flex items-center gap-2"><i aria-hidden="true" className="size-4 rounded-full border-4 border-[var(--c-ink)] bg-[var(--c-surface)]" />{data.location.label === "My current location" ? "You" : "Where you searched"}</li>
              <li className="flex items-center gap-2"><i aria-hidden="true" className="size-2 rounded-full bg-[var(--c-ink)]" />Subway station</li>
            </ul>
            {data.feedsOk && data.feedsOk.s311 === undefined && <p className="text-[0.875rem] text-[var(--c-muted)]">Adding safety scores</p>}

            <div className="nn-sheet">
              {filter !== "kiosks" ? (
                restrooms.length === 0 ? (
                  <p className="py-4 text-lg font-semibold">
                    {restroomsDown ? "Restroom data unavailable right now." : "No restrooms found matching this filter right here."}
                  </p>
                ) : (
                  <ul>
                    {restrooms.map((r) => {
                      const status = statusNow(r);
                      return (
                        <Row key={r.id} name={r.name} meters={r.distMeters} lat={r.lat} lng={r.lng} chosen={selectedId === r.id} onPick={() => setSelectedId(r.id)}>
                          <p className="text-base font-extrabold">
                            <span className={status === "Operational" ? "text-[var(--c-ok)]" : status === "Closed now" ? "" : "text-[var(--c-warn)]"}>{status}</span>
                            {scored && <span className="ml-4">Safety {r.safetyScore}/10, {r.safetyLabel}</span>}
                          </p>
                          <p><b>Listed hours:</b> {r.hours ? r.hours.replace(/\s*\n\s*/g, ", ").replace(/\t/g, " ") : "not listed"}</p>
                          <p className="text-[var(--c-muted)]">
                            {[r.locationType, r.operator, ...(scored ? r.safetyReasons.map((t) => t.replace(/^(\d+) 311 nearby$/, "311 reports nearby: $1")) : []), r.menstrualFriendly && "Supplies", r.accessibility, r.season, r.changingStations?.startsWith("Yes") && `Changing station: ${r.changingStations}`, r.notes]
                              .filter(Boolean)
                              .map((t) => String(t).replace(/\.$/, ""))
                              .join(". ")}
                          </p>
                        </Row>
                      );
                    })}
                  </ul>
                )
              ) : kiosksDown || kiosks.length === 0 ? (
                <p className="py-4 text-lg font-semibold">
                  {kiosksDown ? "LinkNYC kiosk data unavailable right now." : "No live LinkNYC kiosks listed right here."}
                </p>
              ) : (
                <ul>
                  {kiosks.map((k) => (
                    <Row key={k.id} name={k.name} meters={k.distMeters} lat={k.lat} lng={k.lng} chosen={selectedId === k.id} onPick={() => setSelectedId(k.id)}>
                      {k.crossStreets && <p className="text-[var(--c-muted)]">Near {k.crossStreets}</p>}
                    </Row>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {children}

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-x-4 border-t-4 border-[var(--c-ink)] pt-3 text-[0.875rem] text-[var(--c-muted)]">
          <span>Built by Drevic. Need a custom web app or site?</span>
          <a href="https://drevic.com?ref=pitstop" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-bold text-[var(--c-ink)] underline underline-offset-4">
            drevic.com
          </a>
        </footer>
      </main>
    </div>
  );
}
