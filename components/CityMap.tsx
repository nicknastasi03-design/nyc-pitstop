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
  const [state, setState] = useState<"wait" | "ready" | "failed">("wait");
  const [found, setFound] = useState<[number, number] | null>(null);
  const start = me ?? found;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let gone = false;
    if (!document.querySelector("link[data-nnmap]")) {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = `${base}/nnmap/map.css?v=3`;
      css.dataset.nnmap = "1";
      document.head.appendChild(css);
    }
    const slot = document.createElement("span");
    slot.setAttribute("aria-label", label);
    el.appendChild(slot);
    const locate = () => navigator.geolocation?.getCurrentPosition((g) => setFound([g.coords.latitude, g.coords.longitude]), () => alertless(el), { timeout: 10000 });
    const url = `${window.location.origin}${base}/nnmap/map.js?v=3`;
    import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)
      .then((m) => m.mount(slot, { locate: plain ? undefined : locate, plain }))
      .then((r: RealMap) => {
        if (gone) return r.map.remove();
        real.current = r;
        setState("ready");
      })
      .catch(() => !gone && setState("failed"));
    return () => {
      gone = true;
      real.current?.map.remove();
      real.current = null;
      el.replaceChildren();
    };
  }, [base, label, plain]);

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

  return (
    <div ref={host} style={state === "failed" ? { display: "none" } : { position: "relative", minHeight: 420, borderRadius: 14, background: "#111a17" }} />
  );
}

/** Location refused: say so on the button that asked. */
function alertless(el: HTMLElement) {
  const b = el.querySelector(".nnmap-loc");
  if (b) b.textContent = "Couldn't find you. Try again";
}
