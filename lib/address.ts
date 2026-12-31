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

// Text that names another state, or a ZIP outside the city. GeoSearch ignores both and answers with the
// nearest-named NYC building ("1 Main St, Hoboken, NJ" comes back as 1 Main Street, Manhattan).
const STATE_CODES = new Set("al ak az ar ca co ct dc de fl ga hi ia id il in ks ky la ma md me mi mn mo ms mt nc nd ne nh nj nm nv oh ok or pa ri sc sd tn tx ut va vt wa wi wv wy".split(" "));
// New York is left out on purpose. Several of these are also NYC street names, so position matters.
const STATE_NAMES = new Set(("alabama,alaska,arizona,arkansas,california,colorado,connecticut,delaware,florida,georgia,hawaii,idaho,illinois,indiana,iowa,kansas,kentucky,louisiana,maine,maryland,massachusetts,michigan,minnesota,mississippi,missouri,montana,nebraska,nevada,new hampshire,new jersey,new mexico,north carolina,north dakota,ohio,oklahoma,oregon,pennsylvania,puerto rico,rhode island,south carolina,south dakota,tennessee,texas,utah,vermont,virginia,washington,west virginia,wisconsin,wyoming").split(","));
const STREET_TYPES = new Set([...SUFFIX, "broadway", "concourse", "bowery", "way", "walk", "loop", "turnpike", "crescent", "circle", "alley"]);
// 100-104 and 111-114, 116 are the boroughs. In 110 only the ZIPs that reach into Queens count.
const NYC_ZIP = /^(10[0-4]\d\d|1100[145]|11040|11[1-46]\d\d)$/;

const isType = (w: string) => STREET_TYPES.has(WORDS[w] || w);
const hasWord = (words: string[]) => words.some((w) => !/^\d[\d-]*$/.test(w));

export function outsideNyc(query: string): boolean {
  const parts = query
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/(\b(apt|apartment|unit|suite|ste)\b|#)[ #]*[\w-]+(\s+(fl|floor)\b)?/g, " ") // "Apt 4 FL" is a floor, not Florida
    .replace(/\b(\d+(st|nd|rd|th)?|ground|top|basement)\s+(fl|floor)\b/g, " ")
    .split(",")
    .map((p) => p.replace(/[^a-z0-9' -]+/g, " ").split(/\s+/).filter(Boolean))
    .filter((p) => p.length);

  const end = parts[parts.length - 1];
  if (end) {
    if (end.slice(-2).join(" ") === "united states") end.splice(-2);
    else if (end[end.length - 1] === "usa" || end[end.length - 1] === "us") end.pop();
    if (!end.length) parts.pop();
  }

  for (let i = 0; i < parts.length; i++) {
    for (let j = parts[i].length - 1; j >= 0; j--) {
      const m = parts[i][j].match(/^(\d{5})(-\d{4})?$/);
      // A first number, or one with a street after it, is a house number.
      if (!m || (i === 0 && j === 0) || parts[i].slice(j + 1).some(isType)) continue;
      if (!NYC_ZIP.test(m[1])) return true;
      parts[i].splice(j, 1);
    }
  }

  const kept = parts.filter((p) => p.length);
  const last = kept[kept.length - 1];
  if (!last) return false;

  const size = [3, 2, 1].find((n) => {
    if (last.length < n) return false;
    const tail = last.slice(-n).join(" ");
    return STATE_NAMES.has(tail) || (n === 1 && STATE_CODES.has(tail));
  });
  if (!size) return false;
  const state = last.slice(-size).join(" ");
  const before = last.slice(0, -size);
  // "Ct" is also Court, "NE" is also northeast, and single-word state names are also streets.
  const unsure = state === "ct" || state === "ne" || (size === 1 && STATE_NAMES.has(state));
  if (size === 1 && STATE_NAMES.has(state) && /^(fort|mount)$/.test(before[before.length - 1] ?? "")) return false;

  const streetPart = kept.length === 1 || /^\d/.test(last[0]) || before.some(isType);
  if (!streetPart) {
    if (before.length || (state !== "ct" && state !== "ne")) return true;
    return kept.length > 2 || (state === "ct" && kept[0].some(isType)); // a town in between, or "1 Main St, CT"
  }
  if (!hasWord(before)) return false; // "100 New Jersey" is a house number and a street
  if (!unsure) return true;
  // There has to be a street and then a town before it: "1 Main St Stamford CT", not "12 Lane Cove Ct".
  const type = before.findIndex((w, i) => isType(w) && hasWord(before.slice(0, i)));
  return type >= 0 && type < before.length - 1;
}

export const OUTSIDE_NYC = "That address is outside New York City. These tools cover the five boroughs only.";

type Feature = { properties?: { label?: string; name?: string; borough?: string; neighbourhood?: string } };

export function pickAddress<T extends Feature>(query: string, features: T[] | undefined): T | undefined {
  if (outsideNyc(query)) return undefined;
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
