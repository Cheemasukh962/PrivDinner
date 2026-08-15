import { NextResponse } from "next/server";
import { stopVoiceProxy } from "@/lib/voice-proxy";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json()) as { session_id?: string };
  if (!body.session_id) {
    return NextResponse.json({ error: "session_id required" }, { status: 400 });
  }
  await stopVoiceProxy(body.session_id);
  return NextResponse.json({ ok: true });
}
