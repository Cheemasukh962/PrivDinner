import { NextResponse } from "next/server";
import { addAgentEvent, addCall, addCallEvent, attachSearch, createSession, getSession } from "@/lib/store";
import { PLANNER_EMAIL } from "@/lib/planner-email";
import { mirrorSessionToSupabase } from "@/lib/persist-supabase";
import { replayEvents } from "@/lib/replay";
import { runSearch } from "@/lib/search";
import type { StartCallRequest, StartCallResponse } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as StartCallRequest;
  const replay = Boolean(body.replay);
  const session = createSession({
    planner_phone: body.to_phone ?? body.planner_phone ?? null,
    status: "intake",
    brief: { planner_email: PLANNER_EMAIL, ...body.brief },
  });

  if (replay) {
    const callId = `call-${session.id}-intake`;
    addCall(session.id, {
      id: callId,
      session_id: session.id,
      leg: "intake",
      provider: "replay",
      provider_call_id: null,
      status: "completed",
      recording_url: null,
      transcript_text: null,
    });
    const stored = getSession(session.id);
    if (stored) stored.call_events = replayEvents(callId);
    const result = runSearch({ scenario_id: "expo-30", q: "steak" });
    attachSearch(session.id, result.query, result);
    addAgentEvent(session.id, "log", "Replay mode — Expo dinner transcript.");
  } else {
    const call = addCall(session.id, {
      id: `call-${session.id}-intake`,
      session_id: session.id,
      leg: "intake",
      provider: "deepgram",
      provider_call_id: null,
      status: "in_progress",
      recording_url: null,
      transcript_text: null,
    });
    if (call) {
      addCallEvent(
        call.id,
        session.id,
        "system",
        "Dashboard voice ready. Tap Talk and allow the microphone. We are not dialing a phone.",
      );
    }
    addAgentEvent(session.id, "voice", "Deepgram intake on the dashboard — PSTN dial is later.");
  }

  const latest = getSession(session.id);
  if (latest) await mirrorSessionToSupabase(latest);
  const response: StartCallResponse = {
    session_id: session.id,
    call_id: latest?.calls[0]?.id ?? `call-${session.id}-intake`,
    status: latest?.calls[0]?.status ?? "in_progress",
  };
  return NextResponse.json(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start session";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
