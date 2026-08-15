import { NextResponse } from "next/server";
import {
  addAgentEvent,
  addCallEvent,
  completeLiveCalls,
  ensureDemoSession,
  ensureLiveCall,
  getSession,
  updateSession,
} from "@/lib/store";
import type { CallLeg, SessionStatus } from "@/lib/types";

function asPersona(value: unknown): CallLeg {
  if (value === "verify" || value === "relay") return value;
  return "intake";
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = id === "demo" ? ensureDemoSession() : getSession(id);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  const body = (await req.json()) as { persona?: string; action?: string; planner_email?: string };
  const persona = asPersona(body.persona);

  if (body.planner_email?.includes("@")) {
    updateSession(session.id, {
      brief: { ...session.brief, planner_email: body.planner_email.trim() },
    });
    if (!body.action) {
      return NextResponse.json({ ok: true, planner_email: body.planner_email.trim() });
    }
  }

  if (body.action === "stop") {
    completeLiveCalls(session.id);
    addCallEvent(
      session.calls.find((c) => c.provider === "deepgram")?.id ?? `call-${session.id}`,
      session.id,
      "system",
      "Mic closed. Phone dial is still later — this was dashboard voice only.",
    );
    return NextResponse.json({ ok: true, status: getSession(session.id)?.status });
  }

  const call = ensureLiveCall(session.id, persona);
  if (!call) return NextResponse.json({ error: "Could not open live call" }, { status: 400 });

  const status: SessionStatus =
    persona === "verify" ? "verify" : persona === "relay" ? "relay" : "intake";
  updateSession(session.id, { status });

  const line =
    persona === "verify"
      ? "Calling the restaurant (dashboard audio). Recording disclosed. Hold + quote only — not a booking."
      : persona === "relay"
        ? "Back with you. Hold update — they accepted a hold request, not a reservation."
        : "Say yo Twin to wake. Intake on the dashboard — we are not dialing a phone.";

  addCallEvent(call.id, session.id, "system", line);
  addAgentEvent(session.id, "voice", `Deepgram ${persona} started on the dashboard`);
  return NextResponse.json({ call_id: call.id, status });
}
