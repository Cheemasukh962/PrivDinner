import { NextResponse } from "next/server";
import { claimsForVenue, getVenue, spacesForVenue } from "@/data/catalog";
import type { VenueDetailResponse } from "@/lib/types";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const venue = getVenue(id);
  if (!venue) {
    return NextResponse.json({ error: "Venue not found" }, { status: 404 });
  }
  const body: VenueDetailResponse = {
    venue,
    spaces: spacesForVenue(id),
    claims: claimsForVenue(id),
  };
  return NextResponse.json(body);
}
