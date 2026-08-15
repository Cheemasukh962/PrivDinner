import { NextResponse } from "next/server";
import { sendVoiceAudio } from "@/lib/voice-proxy";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const sessionId = req.headers.get("x-session-id");
  if (!sessionId) return NextResponse.json({ error: "x-session-id required" }, { status: 400 });
  try {
    sendVoiceAudio(sessionId, await req.arrayBuffer());
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "audio failed" },
      { status: 400 },
    );
  }
}
