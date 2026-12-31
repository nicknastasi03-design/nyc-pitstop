import { NextRequest, NextResponse } from "next/server";
import { pickAddress } from "@/lib/address";

export const maxDuration = 30;

const RESTROOMS_URL = "https://data.cityofnewyork.us/resource/i7jb-7jku.json";
const LINKNYC_URL = "https://data.cityofnewyork.us/resource/s4kf-3yrf.json";
const S311_URL = "https://data.cityofnewyork.us/resource/erm2-nwe9.json";

async function fetchJson<T>(url: string, timeoutMs = 7500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "NYCPitstop/1.0" },
      signal: controller.signal,
      next: { revalidate: 1800 },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function distMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const cosLat = Math.cos((lat1 * Math.PI) / 180);
  return Math.round(
    Math.hypot((lat2 - lat1) * 111320, (lon2 - lon1) * 111320 * cosLat)
  );
}

function scoreRestroom(params: {
  status: string;
  operator: string;
  locationType: string;
  menstrualFriendly: boolean;
  nearby311Count: number;
}) {
  const { status, operator, locationType, menstrualFriendly, nearby311Count } = params;
  const opLower = `${operator} ${locationType}`.toLowerCase();

  let score = 6.2;
  const reasons: string[] = [];

  // The city's values: Operational, Not Operational, Closed for Construction, Closed.
  if (status === "Operational") {
    score += 1.2;
    reasons.push("In service");
  } else if (/not operational|closed/i.test(status)) {
    score -= 2.5;
    reasons.push("Out of service");
  }

  // Staffed / high-visibility civic locations score higher than isolated park stations
  if (/library|museum|transit|conservancy|recreation|mall|hospital|welcome/.test(opLower)) {
    score += 1.4;
    reasons.push("Staffed/Civic");
  } else if (/park|playground/.test(opLower)) {
    score += 0.2;
  }

  if (menstrualFriendly) {
    score += 0.8;
  }

  // Penalize high density of recent 311 safety/sanitation complaints within 250m
  if (nearby311Count > 0) {
    const penalty = Math.min(2.4, nearby311Count * 0.35);
    score -= penalty;
    if (nearby311Count >= 4) reasons.push(`${nearby311Count} 311 nearby`);
  } else {
    score += 0.3;
  }

  const safetyScore = Number(Math.max(1.0, Math.min(9.9, score)).toFixed(1));
  const safetyLabel =
    safetyScore >= 8.0 ? "High Safety" : safetyScore >= 6.0 ? "Moderate" : "Use Caution";

  return { safetyScore, safetyLabel, safetyReasons: reasons.slice(0, 3) };
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const q = sp.get("q")?.trim();
  let lat = parseFloat(sp.get("lat") || "");
  let lng = parseFloat(sp.get("lng") || "");
  let label = sp.get("label")?.trim() || "Prospect Heights, Brooklyn";

  // 311 can take 20 seconds, so it is only fetched when asked for. The page asks
  // after the restrooms are already on screen.
  const withSafety = sp.get("safety") === "1";

  let missed = false;
  if (q) {
    try {
      const geo = await fetchJson<{
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: { label?: string };
        }>;
      }>(`https://geosearch.planninglabs.nyc/v2/search?text=${encodeURIComponent(q)}&size=10`);
      let feat = pickAddress(q, geo.features);
      // For a place name, the search can offer somewhere unrelated: "Grand Central" gave Esplanade Gardens in Harlem.
      const words = q.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(" ").filter((w) => w.length > 2);
      const shares = (f?: { properties?: { label?: string } }) => words.some((w) => f?.properties?.label?.toLowerCase().includes(w));
      if (!/^\d/.test(q) && words.length && !shares(feat)) {
        const near = await fetchJson<typeof geo>(`https://geosearch.planninglabs.nyc/v2/autocomplete?text=${encodeURIComponent(q)}`);
        feat = near.features?.find(shares);
      }
      missed = !feat;
      if (feat?.geometry?.coordinates) {
        [lng, lat] = feat.geometry.coordinates;
        label = feat.properties?.label || q;
      }
    } catch {
      return NextResponse.json({ error: "The address finder isn't answering. Try again in a moment, or use GPS." }, { status: 502 });
    }
  }

  // A typed address we can't place must not turn into another neighborhood's list.
  if (missed) return NextResponse.json({ error: "Couldn't find that place in NYC. Try a street, a park or a subway station." }, { status: 404 });

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    lat = 40.6775;
    lng = -73.9685;
  }

  const deg = 0.014;
  const box = `latitude between ${(lat - deg).toFixed(5)} and ${(lat + deg).toFixed(
    5
  )} AND longitude between ${(lng - deg * 1.25).toFixed(5)} and ${(
    lng +
    deg * 1.25
  ).toFixed(5)}`;

  const sinceDate = new Date(Date.now() - 30 * 86400 * 1000).toISOString().slice(0, 10);
  // Ask only for the complaint types counted below, so the row limit does not cut off nearby ones.
  const s311Types = ["homeless", "encampment", "drug", "noise", "sanitation", "disorder", "urinating", "safety", "panhandling"]
    .map((t) => `lower(complaint_type) like '%${t}%'`)
    .join(" OR ");
  const s311Where = `created_date >= '${sinceDate}' AND ${box} AND (${s311Types})`;

  const [restRes, linkRes, s311Res] = await Promise.allSettled([
    fetchJson<Array<Record<string, string>>>(
      `${RESTROOMS_URL}?$where=${encodeURIComponent(box)}&$limit=500`
    ),
    fetchJson<Array<Record<string, string>>>(
      `${LINKNYC_URL}?$where=${encodeURIComponent(box)}&$limit=1000`
    ),
    withSafety
      ? fetchJson<Array<Record<string, string>>>(
          `${S311_URL}?$select=latitude,longitude,complaint_type&$where=${encodeURIComponent(s311Where)}&$order=created_date%20DESC&$limit=10000`,
          25000
        )
      : Promise.resolve(null),
  ]);

  const complaints =
    s311Res.status === "fulfilled" && s311Res.value
      ? s311Res.value
          .map((c) => ({
            lat: parseFloat(c.latitude),
            lng: parseFloat(c.longitude),
            type: (c.complaint_type || "").toLowerCase(),
          }))
          .filter(
            (c) =>
              !Number.isNaN(c.lat) &&
              !Number.isNaN(c.lng) &&
              /homeless|encampment|drug|noise|sanitation|disorder|urinating|safety|panhandling/.test(
                c.type
              )
          )
      : [];

  const restrooms =
    restRes.status === "fulfilled"
      ? restRes.value
          .map((r, i) => {
            const rLat = parseFloat(r.latitude);
            const rLng = parseFloat(r.longitude);
            if (Number.isNaN(rLat) || Number.isNaN(rLng)) return null;

            const nearby311Count = complaints.filter(
              (c) => distMeters(rLat, rLng, c.lat, c.lng) <= 250
            ).length;

            const status = r.status || "Unknown";
            const locationType = r.location_type || "Public Facility";
            const operator = r.operator || "NYC";
            const menstrualFriendly = (r.menstrual_friendly || "").toLowerCase() === "yes";

            const safety = scoreRestroom({
              status,
              operator,
              locationType,
              menstrualFriendly,
              nearby311Count,
            });

            return {
              id: `rest-${i}-${r.facility_name}`,
              kind: "restroom" as const,
              name: r.facility_name || "Public Restroom",
              locationType,
              operator,
              status,
              hours: (r.hours_of_operation || "").trim(),
              season: r.open || "",
              accessibility: r.accessibility || "",
              changingStations: (r.changing_stations || "").replace(/"/g, ""),
              notes: r.additional_notes || "",
              menstrualFriendly,
              lat: rLat,
              lng: rLng,
              distMeters: distMeters(lat, lng, rLat, rLng),
              nearby311Count,
              ...safety,
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null)
          .sort((a, b) => a.distMeters - b.distMeters)
      : [];

  const kiosks =
    linkRes.status === "fulfilled"
      ? linkRes.value
          .filter((k) => (k.link_installation_status || "").toLowerCase() === "live")
          .map((k, i) => {
            const kLat = parseFloat(k.latitude);
            const kLng = parseFloat(k.longitude);
            if (Number.isNaN(kLat) || Number.isNaN(kLng)) return null;
            return {
              id: k.link_site_id || `link-${i}`,
              kind: "kiosk" as const,
              name: k.street_address || "LinkNYC Kiosk",
              crossStreets: [k.cross_street_1, k.cross_street_2].filter(Boolean).join(" & "),
              kioskType: k.planned_kiosk_type || "LinkNYC",
              borough: k.boro || "",
              lat: kLat,
              lng: kLng,
              distMeters: distMeters(lat, lng, kLat, kLng),
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null)
          .sort((a, b) => a.distMeters - b.distMeters)
      : [];

  const allOk = [restRes, linkRes, s311Res].every((r) => r.status === "fulfilled");

  return NextResponse.json(
    {
      location: { label, lat, lng },
      restrooms,
      kiosks,
      feedStatuses: [
        { name: "NYC Public Restrooms", ok: restRes.status === "fulfilled", count: restrooms.length },
        { name: "LinkNYC Wi-Fi Kiosks", ok: linkRes.status === "fulfilled", count: kiosks.length },
        ...(withSafety ? [{ name: "311 Safety Signal", ok: s311Res.status === "fulfilled", count: complaints.length }] : []),
      ],
      feedsOk: {
        restrooms: restRes.status === "fulfilled",
        kiosks: linkRes.status === "fulfilled",
        s311: withSafety ? s311Res.status === "fulfilled" : undefined,
      },
    },
    {
      headers: {
        "Cache-Control": allOk
          ? "public, s-maxage=1800, stale-while-revalidate=3600"
          : "no-store",
      },
    }
  );
}
