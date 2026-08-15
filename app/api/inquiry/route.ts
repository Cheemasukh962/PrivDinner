import { NextResponse } from "next/server";
import { getSpace, getVenue } from "@/data/catalog";
import { sendMail } from "@/lib/email";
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

  const plannerCopy = [
    "Private Dining Finder — your inquiry copy.",
    "This is a hold request and written-quote draft. It is not a reservation.",
    "",
    `Venue: ${venue.name}`,
    venue.address ? `Address: ${venue.address}` : null,
    `Room: ${space.name}`,
    `Headcount: ${body.headcount} ${body.format}`,
    venue.events_email ? `Venue email: ${venue.events_email}` : null,
    venue.events_phone ? `Venue phone: ${venue.events_phone}` : null,
    "",
    "--- Message we drafted for the venue ---",
    "",
    packet.body,
  ]
    .filter(Boolean)
    .join("\n");

  const mail = body.planner_email
    ? await sendMail(body.planner_email, packet.subject, plannerCopy)
    : null;

  return NextResponse.json({ ...packet, mail });
}
