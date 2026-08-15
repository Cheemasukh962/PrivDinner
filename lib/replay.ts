import type { CallEvent } from "@/lib/types";

export const EXPO_INTAKE_TRANSCRIPT: Omit<CallEvent, "id" | "call_id">[] = [
  {
    role: "system",
    text: "Call connected. Intake agent online. Replay mode — no live phone yet.",
    occurred_at: "",
  },
  {
    role: "agent",
    text: "Hi — I'm finding private dining rooms. Where is the group starting from?",
    occurred_at: "",
  },
  {
    role: "human",
    text: "We're at 560 20th Street — the Intern Expo. About 30 people, steak dinner, 15 minute walk.",
    occurred_at: "",
  },
  {
    role: "agent",
    text: "Got it. 30 seated, steak, 15 minute walk from 560 20th. Any date?",
    occurred_at: "",
  },
  {
    role: "human",
    text: "Tonight if possible, otherwise tomorrow.",
    occurred_at: "",
  },
  {
    role: "agent",
    text: "Searching now. I'll read back the top rooms with trust labels — I won't invent a number we don't have.",
    occurred_at: "",
  },
];

export function replayEvents(callId: string, base = Date.now() - 90_000): CallEvent[] {
  return EXPO_INTAKE_TRANSCRIPT.map((row, i) => ({
    id: `ce-replay-${i + 1}`,
    call_id: callId,
    role: row.role,
    text: row.text,
    occurred_at: new Date(base + i * 12_000).toISOString(),
  }));
}
