import type { CommuteMode, CommuteResult } from "./types";

const EARTH_M = 6371000;
const WALK_M_PER_MIN = 80;
const DRIVE_M_PER_MIN = 400;

export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const lat1 = rad(a.lat);
  const lat2 = rad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function rad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function estimateCommute(
  origin: { lat: number; lng: number },
  dest: { lat: number; lng: number },
  mode: CommuteMode,
): CommuteResult {
  const distance_meters = Math.round(haversineMeters(origin, dest));
  const speed = mode === "walk" ? WALK_M_PER_MIN : DRIVE_M_PER_MIN;
  const duration_minutes = Math.max(1, distance_meters / speed);
  return {
    mode,
    duration_minutes,
    distance_meters,
    source: "haversine",
  };
}

export async function commuteWithOrs(
  origin: { lat: number; lng: number },
  dest: { lat: number; lng: number },
  mode: CommuteMode,
): Promise<CommuteResult> {
  const key = process.env.ORS_API_KEY;
  if (!key) return estimateCommute(origin, dest, mode);

  const profile = mode === "walk" ? "foot-walking" : "driving-car";
  try {
    const res = await fetch(
      `https://api.openrouteservice.org/v2/matrix/${profile}`,
      {
        method: "POST",
        headers: {
          Authorization: key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          locations: [
            [origin.lng, origin.lat],
            [dest.lng, dest.lat],
          ],
          sources: [0],
          destinations: [1],
          metrics: ["duration", "distance"],
        }),
      },
    );
    if (!res.ok) return estimateCommute(origin, dest, mode);
    const json = (await res.json()) as {
      durations?: number[][];
      distances?: number[][];
    };
    const seconds = json.durations?.[0]?.[0];
    const meters = json.distances?.[0]?.[0];
    if (seconds == null || meters == null) {
      return estimateCommute(origin, dest, mode);
    }
    return {
      mode,
      duration_minutes: seconds / 60,
      distance_meters: Math.round(meters),
      source: "ors",
    };
  } catch {
    return estimateCommute(origin, dest, mode);
  }
}
