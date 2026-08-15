import { NextResponse } from "next/server";
import { createSession, addCallEvent, addAgentEvent } from "@/lib/store";
import { replayEvents } from "@/lib/replay";
import { runSearch } from "@/lib/search";
import { attachSearch } from "@/lib/store";
import type { StartCallRequest, StartCallResponse } from "@/lib/types";

export async function POST(req: Request) {
  const body = (await req.json()) as StartCallRequest;
  const session = createSession({
    planner_phone: body.to_phone ?? body.planner_phone ?? null,
    status: "intake",
    brief: {
      scenario_id: "expo-30",
      headcount: 30,
      format: "seated",
      max_commute_minutes: 15,
      mode: "walk",
      q: "steak",
      origin: {
        address: "560 20th St, San Francisco, CA 94107",
        lat: 37.76055,
        lng: -122.3879,
      },
    },
  });

  const callId = `call-${session.id}-intake`;
  session.calls.push({
    id: callId,
    session_id: session.id,
    leg: "intake",
    provider: process.env.RETELL_API_KEY ? "retell" : "replay",
    provider_call_id: null,
    status: "in_progress",
    recording_url: null,
    transcript_text: null,
  });

  if (!process.env.RETELL_API_KEY) {
    session.call_events = replayEvents(callId);
    const result = runSearch({ scenario_id: "expo-30", q: "steak" });
    attachSearch(session.id, result.query, result);
    addAgentEvent(session.id, "log", "Replay mode — live PSTN is Phase 3. Showing Expo dinner search.");
    session.calls[0].status = "completed";
    session.status = "awaiting_pick";
  } else {
    addCallEvent(callId, session.id, "system", "Dialing planner…");
  }

  const response: StartCallResponse = {
    session_id: session.id,
    call_id: callId,
    status: session.calls[0].status,
  };
  return NextResponse.json(response);
}
