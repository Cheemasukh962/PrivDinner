import { NextResponse } from "next/server";
import { sendVoiceText } from "@/lib/voice-proxy";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json()) as { session_id?: string; text?: string };
  if (!body.session_id || !body.text?.trim()) {
    return NextResponse.json({ error: "session_id and text required" }, { status: 400 });
  }
  try {
    sendVoiceText(body.session_id, body.text.trim());
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "text failed" },
      { status: 400 },
    );
  }
}
