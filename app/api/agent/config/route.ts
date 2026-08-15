import { NextResponse } from "next/server";
import { buildVoiceAgent } from "@/lib/voice-agent";
import type { CallLeg } from "@/lib/types";

function asPersona(value: string | null): CallLeg {
  if (value === "verify" || value === "relay") return value;
  return "intake";
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const persona = asPersona(url.searchParams.get("persona"));
  const sessionId = url.searchParams.get("session_id");
  return NextResponse.json(buildVoiceAgent(persona, sessionId));
}
