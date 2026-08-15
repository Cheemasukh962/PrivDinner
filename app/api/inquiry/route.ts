import { NextResponse } from "next/server";
import { getSpace, getVenue } from "@/data/catalog";
import { buildInquiry } from "@/lib/inquiry";
import type { InquiryRequest } from "@/lib/types";

export async function POST(req: Request) {
  const body = (await req.json()) as InquiryRequest;
  const space = getSpace(body.space_id);
  if (!space) {
    return NextResponse.json({ error: "Unknown space" }, { status: 404 });
  }
  const venue = getVenue(space.venue_id);
  if (!venue) {
    return NextResponse.json({ error: "Unknown venue" }, { status: 404 });
  }
  const packet = buildInquiry(body, venue, space);
  if (/booked/i.test(packet.body) || /booked/i.test(packet.subject)) {
    return NextResponse.json({ error: "Inquiry copy violated hold-only rule" }, { status: 500 });
  }
  return NextResponse.json(packet);
}
