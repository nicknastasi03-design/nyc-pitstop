"use client";

// The NYC Now street map for the Next.js apps. Source of truth: nycnow/shared/CityMap.tsx, copied by shared/sync.sh
// together with public/nnmap (built from nycnow/shared/map). Tapping a place works out the walk in the browser.
import { useEffect, useRef, useState } from "react";

export interface MapPlace {
  id: string;
  p: [number, number]; // latitude, longitude
  n: string;
  t?: string; // a line about it
  q?: string; // what to search for in a maps app
  c?: string; // hex color
  on?: boolean;
  size?: number;
}
interface RealMap {
  show: (items: MapPlace[], pick: (i: number) => void, wide: number, me: [number, number] | null, lines?: number[][][]) => void;
  choose: (p: MapPlace) => void;
  map: { remove: () => void };
  box: HTMLElement;
}

export default function CityMap({ base, label, me = null, places, lines, miles = 0.5, selected, onSelect, plain = false }: {
  base: string; // the app's basePath
  label: string;
  me?: [number, number] | null; // where walks start
  places: MapPlace[];
  lines?: number[][][]; // closed streets, as [lng, lat] lines
  miles?: number; // how far around `me` to show
  selected?: string | null;
  onSelect?: (id: string) => void;
  plain?: boolean; // no routes or directions
}) {
  const host = useRef<HTMLDivElement>(null);
  const real = useRef<RealMap | null>(null);
  const [state, setState] = useState<"wait" | "slow" | "ready" | "failed">("wait");
  const [tries, setTries] = useState(0);
  const [found, setFound] = useState<[number, number] | null>(null);
  const start = me ?? found;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let gone = false;
    if (!document.querySelector("link[data-nnmap]")) {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = `${base}/nnmap/map.css?v=4`;
      css.dataset.nnmap = "1";
      document.head.appendChild(css);
    }
    const slot = document.createElement("span");
    slot.setAttribute("aria-label", label);
    el.appendChild(slot);
    const locate = () => navigator.geolocation?.getCurrentPosition((g) => setFound([g.coords.latitude, g.coords.longitude]), () => alertless(el), { timeout: 10000 });
    // Every step has a limit. After 5 seconds the page offers another try and keeps going, so a slow connection still gets its map.
    const url = `${window.location.origin}${base}/nnmap/map.js?v=8`;
    const load = (u: string) => import(/* webpackIgnore: true */ /* turbopackIgnore: true */ u);
    const late = (ms: number) => new Promise<never>((_, no) => window.setTimeout(() => no(new Error("slow")), ms));
    const slow = () => !gone && setState((s) => (s === "wait" ? "slow" : s));
    const timer = window.setTimeout(slow, 5000);
    const code = load(tries ? `${url}&again=${Date.now()}` : url);
    Promise.race([code, late(9000)])
      .catch(() => Promise.race([Promise.any([code, load(`${url}&again=${Date.now()}`)]), late(40000)]))
      .then((m) => {
        if (gone) throw new Error("gone");
        return m.mount(slot, { locate: plain ? undefined : locate, plain, slow, gone: () => gone, fresh: tries > 0 });
      })
      .then((r: RealMap) => {
        window.clearTimeout(timer);
        if (gone) return r.map.remove();
        real.current = r;
        setState("ready");
      })
      .catch(() => !gone && setState("failed"));
    return () => {
      gone = true;
      window.clearTimeout(timer);
      setState("wait"); // a new label or page starts a new map, which has to be filled again
      real.current?.map.remove();
      real.current = null;
      el.replaceChildren();
    };
  }, [base, label, plain, tries]);

  const lat = start?.[0], lng = start?.[1];
  useEffect(() => {
    if (state !== "ready") return;
    real.current?.show(places, (i) => places[i] && onSelect?.(places[i].id), miles * 29, lat === undefined || lng === undefined ? null : [lat, lng], lines);
  }, [state, places, lines, miles, lat, lng, onSelect]);

  useEffect(() => {
    const p = selected && places.find((x) => x.id === selected);
    if (state === "ready" && p) real.current?.choose(p);
    // Only when the choice changes, not on every new list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, selected]);

  const stuck = state === "slow" || state === "failed";
  return (
    <div style={{ position: "relative" }}>
      <div ref={host} style={state === "failed" ? { display: "none" } : { position: "relative", minHeight: 420, background: "color-mix(in srgb, var(--c, #45dca8) 16%, var(--paper, #fff))" }} />
      {state !== "ready" && (
        <div role="status" style={{ ...(state === "failed" ? { padding: "28px 16px" } : { position: "absolute", inset: 0, padding: 16 }), display: "grid", placeContent: "center", justifyItems: "center", gap: 12, textAlign: "center", background: "color-mix(in srgb, var(--c, #45dca8) 16%, var(--paper, #fff))", color: "var(--ink, #0f1214)" }}>
          <p style={{ margin: 0 }}>{state === "wait" ? "Loading the street map" : state === "slow" ? "The street map is slow to load. The rest of the page works without it." : "The street map didn't load. The rest of the page works without it."}</p>
          {stuck && (
            <button type="button" onClick={() => { setState("wait"); setTries((n) => n + 1); }} style={{ minHeight: 44, padding: "0 16px", border: 0, borderRadius: 10, background: "var(--c, #45dca8)", color: "var(--on, #032a1c)", font: "inherit", fontWeight: 600, cursor: "pointer" }}>
              Try the map again
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Location refused: say so on the button that asked. */
function alertless(el: HTMLElement) {
  const b = el.querySelector(".nnmap-loc");
  if (b) b.textContent = "Couldn't find you. Try again";
}
