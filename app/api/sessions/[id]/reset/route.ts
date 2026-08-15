import { NextResponse } from "next/server";
import { ensureDemoSession, getSession, resetSession } from "@/lib/store";
import { stopVoiceProxy } from "@/lib/voice-proxy";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = id === "demo" ? ensureDemoSession() : getSession(id);
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  await stopVoiceProxy(session.id);
  const next = resetSession(session.id);
  return NextResponse.json(next);
}
