import { CATALOG } from "@/data/catalog";
import { walkMinutesFor } from "@/data/walk-minutes";
import { rankSearch } from "@/lib/ranking";
import { resolveRequest, SCENARIOS } from "@/lib/scenarios";
import type { SearchRequest, SearchResponse } from "@/lib/types";

export function runSearch(input: Partial<SearchRequest>): SearchResponse {
  const req = resolveRequest(input);
  const origin = resolveOrigin(req);
  return rankSearch(req, CATALOG, origin, {
    walkMinutesFor: (venueId) => walkMinutesFor(origin, venueId),
  });
}

export function resolveOrigin(req: SearchRequest): {
  lat: number;
  lng: number;
  label: string;
} {
  if (req.scenario_id && SCENARIOS[req.scenario_id]) {
    const preset = SCENARIOS[req.scenario_id];
    return {
      lat: req.origin.lat ?? preset.origin.lat ?? 0,
      lng: req.origin.lng ?? preset.origin.lng ?? 0,
      label: req.origin.address ?? preset.origin.address ?? preset.label,
    };
  }
  if (req.origin.lat != null && req.origin.lng != null) {
    return {
      lat: req.origin.lat,
      lng: req.origin.lng,
      label: req.origin.address ?? `${req.origin.lat}, ${req.origin.lng}`,
    };
  }
  throw new Error("Origin needs lat/lng or a scenario_id");
}
