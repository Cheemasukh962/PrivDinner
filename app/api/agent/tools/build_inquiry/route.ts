import { NextResponse } from "next/server";
import { getSpace, getVenue } from "@/data/catalog";
import { buildInquiry } from "@/lib/inquiry";
import type { InquiryRequest } from "@/lib/types";

export async function POST(req: Request) {
  const body = (await req.json()) as InquiryRequest;
  const space = getSpace(body.space_id);
  const venue = space ? getVenue(space.venue_id) : null;
  if (!space || !venue) {
    return NextResponse.json({ error: "unknown space" }, { status: 404 });
  }
  return NextResponse.json(buildInquiry(body, venue, space));
}
