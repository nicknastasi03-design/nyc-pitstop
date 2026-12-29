// Picks the GeoSearch result that is the building the visitor typed, or nothing.
// GeoSearch guesses when it doesn't know a building: "600 Washington Ave, Brooklyn" comes back as
// 600 Washington Street in Manhattan. Showing another building's records is worse than showing none.
// Source of truth: nycnow/shared/address.ts, copied by shared/sync.sh.

const WORDS: Record<string, string> = {
  st: "street", str: "street", ave: "avenue", av: "avenue", blvd: "boulevard", pl: "place", rd: "road", dr: "drive",
  pkwy: "parkway", ln: "lane", ct: "court", ter: "terrace", sq: "square", hwy: "highway", expy: "expressway", plz: "plaza",
  e: "east", w: "west", n: "north", s: "south", "b'way": "broadway", bway: "broadway",
  first: "1", second: "2", third: "3", fourth: "4", fifth: "5", sixth: "6", seventh: "7", eighth: "8", ninth: "9", tenth: "10",
};
const SUFFIX = new Set(["street", "avenue", "boulevard", "place", "road", "drive", "parkway", "lane", "court", "terrace", "square", "highway", "expressway", "plaza"]);
const BOROUGH: Array<[string, RegExp]> = [
  ["Brooklyn", /\b(brooklyn|bklyn|bk)\b/i],
  ["Queens", /\bqueens\b/i],
  ["Bronx", /\bbronx\b/i],
  ["Staten Island", /\bstaten island\b/i],
  ["Manhattan", /\bmanhattan\b|\bnew york,? (ny|n\.y\.)\b/i],
];

function tokens(s: string) {
  return s
    .toLowerCase()
    .replace(/\b(\d+)(st|nd|rd|th)\b/g, "$1")
    .replace(/[^a-z0-9' -]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => WORDS[w] || w);
}

function split(line: string) {
  const m = line.trim().match(/^(\d[\d-]*[a-z]?)\s+(.+)$/i);
  return m ? { house: m[1].toLowerCase(), street: tokens(m[2]) } : null;
}

const same = (a: string[], b: string[]) => a.join(" ") === b.join(" ");
const bare = (t: string[]) => (t.length > 1 && SUFFIX.has(t[t.length - 1]) ? t.slice(0, -1) : t);

type Feature = { properties?: { label?: string; name?: string; borough?: string; neighbourhood?: string } };

export function pickAddress<T extends Feature>(query: string, features: T[] | undefined): T | undefined {
  const list = features ?? [];
  const typed = split(query.split(",")[0].replace(/[\s,]+(apt|unit|#|fl|floor)\b.*$/i, ""));
  if (!typed) return list[0]; // a park, station or landmark: trust GeoSearch's order

  const boro = BOROUGH.find(([, re]) => re.test(query))?.[0];
  // Without a comma, whatever follows the street type is a borough or neighborhood.
  const end = typed.street.findIndex((w, i) => i > 0 && SUFFIX.has(w));
  const wanted = [typed.street, end > 0 ? typed.street.slice(0, end + 1) : typed.street];

  const hits = list.filter((f) => {
    const p = f.properties;
    const got = split((p?.name || p?.label || "").split(",")[0]);
    if (!got || got.house !== typed.house) return false;
    if (boro && p?.borough && p.borough !== boro) return false;
    if (wanted.some((w) => same(w, got.street) || (!SUFFIX.has(w[w.length - 1]) && same(w, bare(got.street))))) return true;
    // "900 Grand Concourse Bronx": no street type and no comma, so the words after the street must all name this place.
    if (end > 0 || !same(typed.street.slice(0, got.street.length), got.street)) return false;
    const place = new Set(tokens([(p?.label || "").split(",").slice(1).join(" "), p?.borough, p?.neighbourhood, "ny nyc"].join(" ")));
    return typed.street.slice(got.street.length).every((w) => place.has(w) || /^1\d{4}$/.test(w));
  });
  // The same building can be listed as "350 FIFTH AVENUE" and "350 5 AVENUE". City records use the second form.
  const plain = (f: T) => {
    const n = (f.properties?.name || f.properties?.label || "").split(",")[0].toLowerCase().replace(/^\S+\s+/, "");
    return n === tokens(n).join(" ");
  };
  return hits.find(plain) ?? hits[0];
}

export const NO_ADDRESS = "The city's address list doesn't have that building. Check the number, street and borough, or try the building next door.";
