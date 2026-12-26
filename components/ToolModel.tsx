"use client";

// The tool's 3D miniature and the small display on its control deck.
// Source of truth: nycnow/shared/ToolModel.tsx, copied into each app by nycnow/shared/sync.sh.
// The renders come from nycnow/shared/3d (node render.mjs <slug>) and ship in each app's public/caps.
import { useEffect, useRef, useState } from "react";

const FRAMES = 15;
const REST = 7;

export default function ToolModel({ slug }: { slug: string }) {
  const ref = useRef<HTMLDivElement>(null);

  // Turns with the pointer. The frames load on the first move, so phones and reduced motion never fetch them.
  useEffect(() => {
    const el = ref.current;
    const film = el?.querySelector("i");
    if (!el || !film) return;
    const still = matchMedia("(prefers-reduced-motion: reduce), not all and (hover: hover) and (pointer: fine)");
    const area = el.closest<HTMLElement>(".nn-hero") ?? el;
    let now = REST, goal = REST, raf = 0, state = 0;
    const draw = () => {
      raf = 0;
      now += (goal - now) * 0.16;
      if (Math.abs(goal - now) < 0.02) now = goal;
      film.style.backgroundPosition = `${(Math.round(now) / (FRAMES - 1)) * 100}% 0`;
      if (now !== goal) raf = requestAnimationFrame(draw);
      else if (goal === REST) el.classList.remove("is-turning");
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(draw); };
    const leave = () => { goal = REST; if (state === 2) wake(); };
    const move = (e: PointerEvent) => {
      if (still.matches) return leave();
      const b = area.getBoundingClientRect();
      goal = Math.max(0, Math.min(FRAMES - 1, ((e.clientX - b.left) / b.width) * (FRAMES - 1)));
      if (state === 0) {
        state = 1;
        const src = `/${slug}/caps/${slug}-turn.webp?v=1`;
        const img = new Image();
        img.onload = () => { film.style.backgroundImage = `url("${src}")`; state = 2; el.classList.add("is-turning"); wake(); };
        img.src = src;
      } else if (state === 2) { el.classList.add("is-turning"); wake(); }
    };
    area.addEventListener("pointermove", move);
    area.addEventListener("pointerleave", leave);
    return () => { area.removeEventListener("pointermove", move); area.removeEventListener("pointerleave", leave); cancelAnimationFrame(raf); };
  }, [slug]);

  return (
    <div ref={ref} aria-hidden="true" className="nn-model">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/${slug}/caps/${slug}.webp?v=1`} width={800} height={800} alt="" fetchPriority="high" />
      <i />
    </div>
  );
}

// Without a value the display shows New York time. It is set after load, so a prerendered page never shows an old one.
export function ToolLcd({ label, value, note, busy }: { label?: string; value?: string | number | null; note: string; busy?: boolean }) {
  const [time, setTime] = useState("");
  const idle = value === undefined || value === null;
  useEffect(() => {
    if (!idle) return;
    const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
    const set = () => setTime(f.format(new Date()));
    const first = setTimeout(set, 0);
    const every = setInterval(set, 15000);
    return () => { clearTimeout(first); clearInterval(every); };
  }, [idle]);
  return (
    <div className={`nn-lcd ${busy ? "is-busy" : ""}`}>
      <span className="nn-lcd-l">{idle ? label || "New York" : label}</span>
      <span className="nn-lcd-v">{idle ? time || "\u00a0" : value}</span>
      <span className="nn-lcd-n">{note}</span>
    </div>
  );
}
