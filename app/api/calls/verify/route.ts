import { NextResponse } from "next/server";
import { addAgentEvent, getSession, updateSession } from "@/lib/store";

export async function POST(req: Request) {
  const { session_id } = (await req.json()) as { session_id?: string };
  const session = session_id ? getSession(session_id) : null;
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  updateSession(session.id, { status: "verify" });
  addAgentEvent(
    session.id,
    "verify",
    "Verify call is queued. Live PSTN is Phase 3 — use replay or Call to verify later.",
  );
  return NextResponse.json({
    session_id: session.id,
    call_id: `call-${session.id}-verify`,
    status: "queued",
    note: "Voice verify is stubbed. Search and dashboard work without it.",
  });
}
