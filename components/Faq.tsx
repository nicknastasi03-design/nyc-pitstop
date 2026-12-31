import type { ReactNode } from "react";
import { FAQ, RELATED, SITE } from "@/lib/seo";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      "@id": `${SITE.url}#app`,
      name: SITE.name,
      url: SITE.url,
      description: SITE.tagline,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      isPartOf: { "@type": "WebSite", name: "NYC Now", url: "https://nycnow.app/" },
      publisher: { "@type": "Organization", name: "Drevic", url: "https://drevic.com" },
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE.url}#faq`,
      mainEntity: FAQ.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ],
};

// Usual hours by restroom type. Sources are linked under the table.
const HOURS = [
  { type: "Park", hours: "Most are 8 a.m. to 4 p.m., later seasonally", source: "NYC Parks", url: "https://www.nycgovparks.org/facilities/restrooms" },
  { type: "Library", hours: "Set by each branch. On the November 4, 2026 list, 182 of 192 operational library restrooms are at branches closed Sunday", source: "City restroom list", url: "https://data.cityofnewyork.us/d/i7jb-7jku" },
  { type: "Public plaza pilot units", hours: "Daily, 7 a.m. to 10 p.m.", source: "NYC DOT", url: "https://www.nyc.gov/html/dot/html/infrastructure/restrooms.shtml" },
  { type: "Automatic public toilet", hours: "8 a.m. to 8 p.m.", source: "NYC DOT", url: "https://www.nyc.gov/html/dot/html/infrastructure/restrooms.shtml" },
  { type: "Subway station (select stations)", hours: "7 a.m. to 7 p.m., closed noon to 1 p.m. for cleaning", source: "MTA", url: "https://www.mta.info/bathrooms" },
];

/** Server-rendered questions, related tools and structured data, shown above the footer. */
export default function Faq(): ReactNode {
  return (
    <>
      <section aria-labelledby="hours-heading" className="mt-14">
        <h2 id="hours-heading" className="dk-display text-[2rem]">
          NYC public restroom hours by type
        </h2>
        <div className="mt-3">
          <table className="block w-full text-left text-base sm:table">
            <thead className="sr-only sm:not-sr-only sm:table-header-group">
              <tr className="border-b-4 border-[var(--c-ink)]">
                <th scope="col" className="py-2 sm:pr-5">Restroom</th>
                <th scope="col" className="py-2 sm:pr-5">Usual hours</th>
                <th scope="col" className="py-2 sm:pr-5">Source</th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-[var(--c-border)] sm:table-row-group">
              {HOURS.map((h) => (
                <tr key={h.type} className="block py-3 sm:table-row">
                  <th scope="row" className="block align-top text-[1.25rem] leading-tight font-extrabold [font-stretch:84%] sm:table-cell sm:py-3 sm:pr-5">{h.type}</th>
                  <td className="block py-1 align-top leading-snug sm:table-cell sm:py-3 sm:pr-5">{h.hours}</td>
                  <td className="block align-top text-[0.9375rem] text-[var(--c-muted)] sm:table-cell sm:py-3">
                    <a href={h.url} className="inline-flex min-h-11 items-center font-semibold">{h.source}</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-[var(--c-muted)]">
          The <a href="https://data.cityofnewyork.us/d/i7jb-7jku" className="font-semibold">city restroom list</a>,
          updated November 4, 2026 and checked December 29, 2026, has 1,100 entries: 998 operational, 74 not operational and 28 closed.
          Of the operational ones, 872 are year-round and 126 are seasonal. Hours are blank on 90 entries and some contain typos.
          Heading to a park anyway? <a href="https://nycnow.app/courts" className="font-semibold">Open Courts</a> shows
          sports courts nearby. Taking the train to a station restroom? Check <a href="https://nycsubway.app/" className="font-semibold">subway delays</a> first.
        </p>
      </section>
      <section aria-labelledby="faq-heading" className="mt-14">
        <h2 id="faq-heading" className="dk-display text-[2rem]">
          Questions
        </h2>
        <div className="mt-3 divide-y divide-[var(--c-border)]">
          {FAQ.map((f) => (
            <details key={f.q} className="group py-2">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">
                <h3 className="text-lg leading-snug">{f.q}</h3>
                <span aria-hidden="true" className="text-2xl transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-1 mb-2 max-w-2xl text-base leading-relaxed text-[var(--c-muted)]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
      <section aria-labelledby="related-heading" className="mt-10">
        <h2 id="related-heading" className="dk-display text-[2rem]">
          Related tools
        </h2>
        <ul className="mt-3 divide-y divide-[var(--c-border)] text-base text-[var(--c-muted)]">
          {RELATED.map((r) => (
            <li key={r.slug}>
              <a href={r.slug === "subway" ? "https://nycsubway.app/" : `https://nycnow.app/${r.slug}`} className="nn-row block py-3 leading-snug">
                <b className="text-[var(--c-ink)] underline decoration-[var(--c)] decoration-[3px] underline-offset-4">{r.name}</b>: {r.what}
              </a>
            </li>
          ))}
        </ul>
      </section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
