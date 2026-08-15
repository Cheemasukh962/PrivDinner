import { NextResponse } from "next/server";
import { getSession, updateSession, addAgentEvent } from "@/lib/store";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    session_id?: string;
    space_id?: string;
    ordinal?: number;
  };
  const session = body.session_id ? getSession(body.session_id) : null;
  if (!session) return NextResponse.json({ error: "session not found" }, { status: 404 });

  let spaceId = body.space_id ?? null;
  if (!spaceId && body.ordinal != null && session.last_search) {
    const idx = body.ordinal - 1;
    spaceId = session.last_search.results[idx]?.space.id ?? null;
  }
  if (!spaceId) {
    return NextResponse.json({ error: "Could not resolve space" }, { status: 400 });
  }
  updateSession(session.id, { chosen_space_id: spaceId, status: "awaiting_pick" });
  addAgentEvent(session.id, "select", `Selected ${spaceId}`);
  return NextResponse.json({ session_id: session.id, chosen_space_id: spaceId });
}
