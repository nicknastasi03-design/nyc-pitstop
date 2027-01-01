// The tool's object, its answer, and the loading frame.
// Source of truth: nycnow/shared/ToolModel.tsx, copied into each app by nycnow/shared/sync.sh.
// The objects are the base-free renders, in each app's public/caps as <slug>-free.webp and <slug>-free-s.webp.

// Pixel sizes of each app's large render, so the browser can pick the right file and nothing shifts.
const SIZE: Record<string, [number, number]> = {
  airport: [1200, 1177], blockwatch: [1200, 1020], crowd: [1200, 909], farecheck: [901, 1200], food: [857, 1200], landlord: [1116, 1200],
  night: [928, 1200], park: [782, 1200], pitstop: [930, 1200], rent: [904, 1200], ticketfight: [1200, 793], towed: [992, 1200],
};

export default function ToolModel({ slug }: { slug: string }) {
  const [w, h] = SIZE[slug] ?? [1200, 1200];
  const small = 800 / Math.max(w, h);
  // How wide the object is actually drawn: it is fitted inside a box about 1.04 as wide as it is tall.
  const wide = Math.min(1, (w / h) * 0.96);
  return (
    <div aria-hidden="true" className="nn-model">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/${slug}/caps/${slug}-free.webp?v=3`}
        srcSet={`/${slug}/caps/${slug}-free-s.webp?v=4 ${Math.round(w * small)}w, /${slug}/caps/${slug}-free.webp?v=3 ${w}w`}
        sizes={`(min-width: 900px) ${Math.round(480 * wide)}px, (min-width: 600px) ${Math.round(380 * wide)}px, ${Math.round(310 * wide)}px`}
        width={w}
        height={h}
        alt=""
        fetchPriority="high"
      />
    </div>
  );
}

// A picture to share, drawn by public/share.js (from nycnow/shared/share.js), which fills in the tool's name, colour, source and link.
// Use either answer (words) or big and unit (a number). Never put in a plate, a ticket number or a GPS position.
export type ShareCard = { slug: string; title: string; answer?: string; big?: string | number; unit?: string; notes: string[]; q?: string; head?: string; date?: string };

const sharer = () =>
  typeof window === "undefined" ? undefined : (window as unknown as { NYCShare?: { open(card: ShareCard): void } }).NYCShare;

// The answer, in big type. Without a value it shows two dashes. It never shows a clock: this is where the answer goes.
// share: what the Share button puts on its picture. Leave it out for questions, loading and errors, and there is no button.
export function ToolLcd({ label, value, note, busy, share }: { label?: string; value?: string | number | null; note: string; busy?: boolean; share?: ShareCard | null }) {
  return (
    <div className={`nn-lcd ${busy ? "is-busy" : ""}`}>
      {label && <span className="nn-lcd-l" data-motion-read="">{label}</span>}
      <span className="nn-lcd-v">{value ?? "--"}</span>
      <span className="nn-lcd-n" data-motion-read="">{note}</span>
      {share && !busy && (
        <button type="button" className="nn-share" onClick={() => sharer()?.open(share)}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11V2M5.5 5.2 9 1.8l3.5 3.4M3 9.5V16h12V9.5" /></svg>
          {share.head ?? "Share this"}
        </button>
      )}
    </div>
  );
}

// app/loading.tsx renders this. The object is in the first paint, so it can travel over from the homepage.
export function ToolLoading({ slug, title }: { slug: string; title: string }) {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6" aria-busy="true">
      <div className="nn-hero">
        <div>
          <div className="nn-h1">{title}</div>
        </div>
        <ToolModel slug={slug} />
        <div className="nn-deck">
          <div className="nn-lcd">
            <span className="nn-lcd-n">Loading</span>
          </div>
        </div>
      </div>
    </div>
  );
}
