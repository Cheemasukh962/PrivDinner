import { NextResponse } from "next/server";
import { geocodeQueryAsync } from "@/lib/geocode";
import { runSearch } from "@/lib/search";
import { attachSearch } from "@/lib/store";
import type { SearchRequest } from "@/lib/types";

export async function POST(req: Request) {
  const body = (await req.json()) as Partial<SearchRequest> & {
    session_id?: string;
    origin_address?: string;
  };
  if (body.origin_address && body.origin?.lat == null) {
    const geo = await geocodeQueryAsync(body.origin_address);
    if (geo) {
      body.origin = { lat: geo.lat, lng: geo.lng, address: geo.label };
    }
  }
  try {
    const result = runSearch(body);
    if (body.session_id) attachSearch(body.session_id, result.query, result);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "search failed" },
      { status: 400 },
    );
  }
}
