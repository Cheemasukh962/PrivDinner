import { NextResponse } from "next/server";
import { addAgentEvent, getSession } from "@/lib/store";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    session_id?: string;
    space_id?: string;
    fields?: Record<string, unknown>;
  };
  if (!body.session_id || !getSession(body.session_id)) {
    return NextResponse.json({ error: "session not found" }, { status: 404 });
  }
  addAgentEvent(body.session_id, "confirmation", "Logged venue confirmation (not a booking)", {
    space_id: body.space_id,
    fields: body.fields ?? {},
  });
  return NextResponse.json({ ok: true });
}
