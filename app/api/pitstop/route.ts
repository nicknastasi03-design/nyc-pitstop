import { NextRequest, NextResponse } from "next/server";

const RESTROOMS_URL = "https://data.cityofnewyork.us/resource/i7jb-7jku.json";
const LINKNYC_URL = "https://data.cityofnewyork.us/resource/s4kf-3yrf.json";

async function fetchJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);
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

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const q = sp.get("q")?.trim();
  let lat = parseFloat(sp.get("lat") || "");
  let lng = parseFloat(sp.get("lng") || "");
  let label = sp.get("label")?.trim() || "Prospect Heights, Brooklyn";

  if (q) {
    try {
      const geo = await fetchJson<{
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: { label?: string };
        }>;
      }>(`https://geosearch.planninglabs.nyc/v2/search?text=${encodeURIComponent(q)}&size=1`);
      const feat = geo.features?.[0];
      if (feat?.geometry?.coordinates) {
        [lng, lat] = feat.geometry.coordinates;
        label = feat.properties?.label || q;
      }
    } catch {
      /* fallback to provided or default coords */
    }
  }

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    lat = 40.6775;
    lng = -73.9685;
  }

  const deg = 0.014; // ~1.5 km radius
  const box = `latitude between ${(lat - deg).toFixed(5)} and ${(lat + deg).toFixed(
    5
  )} AND longitude between ${(lng - deg * 1.25).toFixed(5)} and ${(
    lng +
    deg * 1.25
  ).toFixed(5)}`;

  const [restRes, linkRes] = await Promise.allSettled([
    fetchJson<Array<Record<string, string>>>(
      `${RESTROOMS_URL}?$where=${encodeURIComponent(box)}&$limit=60`
    ),
    fetchJson<Array<Record<string, string>>>(
      `${LINKNYC_URL}?$where=${encodeURIComponent(box)}&$limit=60`
    ),
  ]);

  const restrooms =
    restRes.status === "fulfilled"
      ? restRes.value
          .map((r, i) => {
            const rLat = parseFloat(r.latitude);
            const rLng = parseFloat(r.longitude);
            if (Number.isNaN(rLat) || Number.isNaN(rLng)) return null;
            return {
              id: `rest-${i}-${r.facility_name}`,
              kind: "restroom" as const,
              name: r.facility_name || "Public Restroom",
              locationType: r.location_type || "Public Facility",
              operator: r.operator || "NYC",
              status: r.status || "Unknown",
              menstrualFriendly: (r.menstrual_friendly || "").toLowerCase() === "yes",
              lat: rLat,
              lng: rLng,
              distMeters: distMeters(lat, lng, rLat, rLng),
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

  return NextResponse.json({
    location: { label, lat, lng },
    restrooms,
    kiosks,
    feedStatuses: [
      {
        name: "NYC Public Restrooms",
        ok: restRes.status === "fulfilled",
        count: restrooms.length,
      },
      {
        name: "LinkNYC Wi-Fi Kiosks",
        ok: linkRes.status === "fulfilled",
        count: kiosks.length,
      },
    ],
  });
}
