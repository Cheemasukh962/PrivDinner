import { NextResponse } from "next/server";
import { CATALOG, getSpace } from "@/data/catalog";
import { rankSearch } from "@/lib/ranking";
import { walkMinutesFor } from "@/data/walk-minutes";
import { SCENARIOS } from "@/lib/scenarios";
import type { CompareRequest } from "@/lib/types";

export async function POST(req: Request) {
  const body = (await req.json()) as CompareRequest;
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
  const origin = {
    lat: SCENARIOS["expo-30"].origin.lat!,
    lng: SCENARIOS["expo-30"].origin.lng!,
    label: SCENARIOS["expo-30"].origin.address!,
  };
  const ranked = rankSearch(
    {
      origin,
      headcount: 30,
      format: "seated",
      max_commute_minutes: 30,
      mode: "walk",
    },
    catalog,
    origin,
    { walkMinutesFor: (venueId) => walkMinutesFor(origin, venueId) },
  );
  const wanted = new Set(ids);
  return NextResponse.json({
    candidates: ranked.results.filter((r) => wanted.has(r.space.id)),
  });
}
