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

/** Server-rendered questions, related tools and structured data, shown above the footer. */
export default function Faq(): ReactNode {
  return (
    <>
      <section aria-labelledby="faq-heading" className="mt-14">
        <h2 id="faq-heading" className="dk-display text-2xl font-semibold sm:text-3xl">
          Questions
        </h2>
        <div className="nn-sheet mt-4 divide-y divide-[var(--c-border)]">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-4 py-3 sm:px-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">
                <h3 className="text-base">{f.q}</h3>
                <span aria-hidden="true" className="text-[var(--c-muted)] transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-[var(--c-muted)]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
      <section aria-labelledby="related-heading" className="mt-10">
        <h2 id="related-heading" className="dk-display text-2xl font-semibold sm:text-3xl">
          Related tools
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-[var(--c-muted)]">
          {RELATED.map((r) => (
            <li key={r.slug}>
              <a href={`https://nycnow.app/${r.slug}`} className="inline-block py-1 font-semibold text-[var(--c-accent)] hover:underline">
                {r.name}
              </a>
              : {r.what}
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
