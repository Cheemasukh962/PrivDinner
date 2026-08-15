import { NextResponse } from "next/server";
import { startVoiceProxy } from "@/lib/voice-proxy";
import type { CallLeg } from "@/lib/types";

export const runtime = "nodejs";

function asPersona(value: unknown): CallLeg {
  if (value === "verify" || value === "relay") return value;
  return "intake";
}

export async function POST(req: Request) {
  const body = (await req.json()) as { session_id?: string; persona?: string };
  if (!body.session_id) {
    return NextResponse.json({ error: "session_id required" }, { status: 400 });
  }
  try {
    const result = await startVoiceProxy(body.session_id, asPersona(body.persona));
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not start voice" },
      { status: 500 },
    );
  }
}
