import { NextResponse } from "next/server";
import { addCallEvent, ensureDemoSession, ensureLiveCall, getSession } from "@/lib/store";
import type { CallEvent } from "@/lib/types";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = id === "demo" ? ensureDemoSession() : getSession(id);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  const body = (await req.json()) as { role?: CallEvent["role"]; text?: string };
  const text = body.text?.trim();
  const role = body.role;
  if (!text || !role || !["agent", "human", "system"].includes(role)) {
    return NextResponse.json({ error: "role and text are required" }, { status: 400 });
  }

  const open =
    session.calls.find((c) => c.provider === "deepgram" && c.status === "in_progress") ??
    ensureLiveCall(session.id, "intake");
  if (!open) return NextResponse.json({ error: "No live call" }, { status: 400 });

  const event = addCallEvent(open.id, session.id, role, text);
  return NextResponse.json(event);
}
