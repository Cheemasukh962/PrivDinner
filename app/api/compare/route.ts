import { NextResponse } from "next/server";
import { CATALOG, getSpace } from "@/data/catalog";
import { rankSearch } from "@/lib/ranking";
import { walkMinutesFor } from "@/data/walk-minutes";
import { SCENARIOS } from "@/lib/scenarios";
import type { CompareRequest, EventFormat, CommuteMode } from "@/lib/types";

type CompareBody = CompareRequest & {
  origin?: { lat?: number; lng?: number; address?: string };
  headcount?: number;
  format?: EventFormat;
  mode?: CommuteMode;
  max_commute_minutes?: number;
};

export async function POST(req: Request) {
  const body = (await req.json()) as CompareBody;
  const ids = body.space_ids ?? [];
  if (ids.length < 2 || ids.length > 4) {
    return NextResponse.json({ error: "Compare 2–4 spaces" }, { status: 400 });
  }
  const spaces = ids.map((id) => getSpace(id)).filter(Boolean);
  if (spaces.length !== ids.length) {
    return NextResponse.json({ error: "Unknown space id" }, { status: 404 });
  }
  const venueIds = new Set(spaces.map((s) => s!.venue_id));
  const catalog = {
    venues: CATALOG.venues.filter((v) => venueIds.has(v.id)),
    spaces: CATALOG.spaces.filter((s) => venueIds.has(s.venue_id)),
    claims: CATALOG.claims.filter((c) => venueIds.has(c.venue_id)),
    tags: CATALOG.tags,
  };
  const fallback = SCENARIOS["expo-30"];
  const origin = {
    lat: body.origin?.lat ?? fallback.origin.lat!,
    lng: body.origin?.lng ?? fallback.origin.lng!,
    label: body.origin?.address ?? fallback.origin.address!,
  };
  const ranked = rankSearch(
    {
      origin,
      headcount: body.headcount ?? 30,
      format: body.format ?? "seated",
      max_commute_minutes: body.max_commute_minutes ?? 30,
      mode: body.mode ?? "walk",
    },
    catalog,
    origin,
    { walkMinutesFor: (venueId) => walkMinutesFor(origin, venueId) },
  );
  const wanted = new Set(ids);
  const byId = new Map(ranked.results.map((r) => [r.space.id, r]));
  return NextResponse.json({
    candidates: ids.map((id) => byId.get(id)).filter(Boolean),
  });
}
