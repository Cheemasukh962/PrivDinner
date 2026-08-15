import { NextResponse } from "next/server";
import { runSearch } from "@/lib/search";
import { attachSearch, getSession, updateSession } from "@/lib/store";
import type { SearchRequest } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<SearchRequest> & { session_id?: string };
    const result = runSearch(body);
    if (body.session_id && getSession(body.session_id)) {
      attachSearch(body.session_id, result.query, result);
      updateSession(body.session_id, { status: "awaiting_pick" });
    }
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
