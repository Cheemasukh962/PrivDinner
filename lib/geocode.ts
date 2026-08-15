import { SCENARIOS } from "@/lib/scenarios";
import { CATALOG } from "@/data/catalog";
import type { GeocodeResponse, Origin } from "@/lib/types";

const PLACES: { keys: string[]; lat: number; lng: number; label: string }[] = [
  {
    keys: ["1560 broadway", "times square"],
    lat: 40.758,
    lng: -73.9855,
    label: "1560 Broadway, New York, NY 10036",
  },
  {
    keys: ["415 mission", "salesforce"],
    lat: 37.7897,
    lng: -122.3969,
    label: "415 Mission St, San Francisco, CA 94105",
  },
  {
    keys: ["2005 kalia", "hilton hawaiian", "waikiki"],
    lat: 21.28304,
    lng: -157.83706,
    label: "2005 Kalia Rd, Honolulu, HI 96815",
  },
  {
    keys: ["560 20th", "dogpatch", "intern expo", "yc"],
    lat: 37.76055,
    lng: -122.3879,
    label: "560 20th St, San Francisco, CA 94107",
  },
];

export async function geocodeQueryAsync(
  query: string,
  focus?: Origin,
): Promise<GeocodeResponse | null> {
  const local = geocodeQuery(query, focus);
  if (local) return local;
  return geocodeGoogle(query, focus);
}

async function geocodeGoogle(query: string, focus?: Origin): Promise<GeocodeResponse | null> {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key || !query.trim()) return null;
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", query.trim());
  url.searchParams.set("key", key);
  if (focus?.lat != null && focus.lng != null) {
    url.searchParams.set("bounds", `${focus.lat - 0.3},${focus.lng - 0.3}|${focus.lat + 0.3},${focus.lng + 0.3}`);
  }
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      status: string;
      results?: { formatted_address: string; geometry: { location: { lat: number; lng: number } } }[];
    };
    const hit = json.results?.[0];
    if (json.status !== "OK" || !hit) return null;
    return {
      lat: hit.geometry.location.lat,
      lng: hit.geometry.location.lng,
      label: hit.formatted_address,
      confidence: 0.8,
    };
  } catch {
    return null;
  }
}

export function geocodeQuery(query: string, _focus?: Origin): GeocodeResponse | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;

  for (const scenario of Object.values(SCENARIOS)) {
    const addr = scenario.origin.address?.toLowerCase() ?? "";
    if (q === scenario.scenario_id || (addr && addr.includes(q)) || q.includes(addr.slice(0, 12))) {
      return {
        lat: scenario.origin.lat!,
        lng: scenario.origin.lng!,
        label: scenario.origin.address!,
        confidence: 0.95,
      };
    }
  }

  for (const place of PLACES) {
    if (place.keys.some((k) => q.includes(k) || k.includes(q))) {
      return { lat: place.lat, lng: place.lng, label: place.label, confidence: 0.9 };
    }
  }

  const venue = CATALOG.venues.find((v) => {
    const name = v.name.toLowerCase();
    const addr = (v.address ?? "").toLowerCase();
    return name.includes(q) || q.includes(name) || (addr && addr.includes(q));
  });
  if (venue?.lat != null && venue.lng != null && venue.address) {
    return {
      lat: venue.lat,
      lng: venue.lng,
      label: venue.address,
      confidence: venue.address_trust === "verified" ? 0.85 : 0.5,
    };
  }

  return null;
}
