// City records come in capitals ("THROOP AVENUE", "350 5 AVENUE, New York, NY, USA"). These make them readable.
// For display only: keep the original text for lookups. Source of truth: nycnow/shared/names.ts, copied by shared/sync.sh.

const KEEP = new Set(["LLC", "LLP", "LP", "INC", "NYC", "NY", "JFK", "FDR", "MTA", "DOT", "DOB", "HPD", "DOF", "USA", "BBQ", "II", "III", "IV", "NE", "NW", "SE", "SW", "YMCA", "YWCA", "PS", "IS", "HS", "TV", "DJ", "HDFC", "ESRT"]);
const SMALL = new Set(["and", "of", "the", "at", "to", "in", "on", "for", "between", "from", "de", "la"]);

function word(w: string, first: boolean) {
  const bare = w.replace(/[^A-Za-z]/g, "");
  if (KEEP.has(bare)) return w;
  const low = w.toLowerCase();
  if (!first && SMALL.has(low)) return low;
  if (/^\d+(st|nd|rd|th)$/.test(low)) return low;
  // Capital after the start, a hyphen, slash, dot, comma, bracket or ampersand, and after O' and D' but not in "Joe's".
  return low.replace(/(^|[-/.,(&"])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/^([OD]')([a-z])/, (_, a, b) => a + b.toUpperCase());
}

/** "THROOP AVENUE" to "Throop Avenue". Text that already has lower case letters is left alone. */
export function nice(s: string | null | undefined): string {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  if (!t || /[a-z]/.test(t)) return t;
  return t.split(" ").map((w, i) => word(w, i === 0)).join(" ");
}

/** "350 5 AVENUE, New York, NY, USA" to "350 5 Avenue, Manhattan". */
export function niceAddress(s: string | null | undefined): string {
  const parts = (s ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  const out = parts.filter((p, i) => i === 0 || !/^(USA|NY|N\.Y\.)( \d{5})?$/i.test(p)).map(nice);
  return out.map((p, i) => (i > 0 && /^new york$/i.test(p) ? "Manhattan" : p)).join(", ");
}
