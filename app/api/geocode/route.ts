import { NextResponse } from "next/server";
import { geocodeQuery } from "@/lib/geocode";
import type { GeocodeRequest } from "@/lib/types";

export async function POST(req: Request) {
  const body = (await req.json()) as GeocodeRequest;
  const hit = geocodeQuery(body.query ?? "", body.focus);
  if (!hit) {
    return NextResponse.json(
      { error: "Could not geocode that place. Try a scenario chip or a known address." },
      { status: 404 },
    );
  }
  return NextResponse.json(hit);
}
