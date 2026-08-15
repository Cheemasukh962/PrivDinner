import { NextResponse } from "next/server";
import { runSearch } from "@/lib/search";
import type { SearchRequest } from "@/lib/types";

export async function POST(req: Request) {
  const body = (await req.json()) as Partial<SearchRequest>;
  try {
    return NextResponse.json(runSearch(body));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "search failed" },
      { status: 400 },
    );
  }
}
