import { NextResponse } from "next/server";
import { claimsForVenue, getVenue, spacesForVenue } from "@/data/catalog";

export async function POST(req: Request) {
  const { venue_id } = (await req.json()) as { venue_id?: string };
  if (!venue_id) return NextResponse.json({ error: "venue_id required" }, { status: 400 });
  const venue = getVenue(venue_id);
  if (!venue) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({
    venue,
    spaces: spacesForVenue(venue_id),
    claims: claimsForVenue(venue_id),
  });
}
