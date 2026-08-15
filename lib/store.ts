import { loadPersistedSessions, savePersistedSessions } from "@/lib/persist";
import { mirrorSessionToSupabase } from "@/lib/persist-supabase";
import type {
  AgentEvent,
  Call,
  CallEvent,
  CallLeg,
  SearchRequest,
  SearchResponse,
  Session,
  SessionStatus,
} from "@/lib/types";

export type StoredSession = Session & {
  last_search: SearchResponse | null;
  calls: Call[];
  call_events: CallEvent[];
  agent_events: AgentEvent[];
};

const sessions = new Map<string, StoredSession>();
for (const row of loadPersistedSessions() as StoredSession[]) {
  if (row?.id) sessions.set(row.id, row);
}

function persist(session?: StoredSession) {
  savePersistedSessions([...sessions.values()]);
  if (session) void mirrorSessionToSupabase(session);
}

function now() {
  return new Date().toISOString();
}

function id(prefix: string) {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createSession(partial: {
  planner_phone?: string | null;
  brief?: Session["brief"];
  status?: SessionStatus;
}): StoredSession {
  const ts = now();
  const session: StoredSession = {
    id: id("ses"),
    status: partial.status ?? "created",
    planner_phone: partial.planner_phone ?? null,
    venue_phone: null,
    brief: partial.brief ?? {},
    chosen_space_id: null,
    created_at: ts,
    updated_at: ts,
    last_search: null,
    calls: [],
    call_events: [],
    agent_events: [],
  };
  sessions.set(session.id, session);
  persist(session);
  return session;
}

export function getSession(sessionId: string): StoredSession | null {
  return sessions.get(sessionId) ?? null;
}

export function cacheSession(session: StoredSession): StoredSession {
  sessions.set(session.id, session);
  return session;
}

export function resetSession(sessionId: string): StoredSession | null {
  const session = sessions.get(sessionId);
  if (!session) return null;
  const email = session.brief.planner_email;
  session.status = "created";
  session.venue_phone = null;
  session.brief = email ? { planner_email: email } : {};
  session.chosen_space_id = null;
  session.last_search = null;
  session.calls = [];
  session.call_events = [];
  session.agent_events = [];
  session.updated_at = now();
  persist(session);
  return session;
}

export function updateSession(
  sessionId: string,
  patch: Partial<Pick<StoredSession, "status" | "brief" | "chosen_space_id" | "last_search" | "venue_phone">>,
): StoredSession | null {
  const session = sessions.get(sessionId);
  if (!session) return null;
  Object.assign(session, patch, { updated_at: now() });
  persist(session);
  return session;
}

export function addAgentEvent(
  sessionId: string,
  kind: string,
  text: string,
  payload: Record<string, unknown> = {},
): AgentEvent | null {
  const session = sessions.get(sessionId);
  if (!session) return null;
  const event: AgentEvent = {
    id: id("ae"),
    session_id: sessionId,
    kind,
    payload: { text, ...payload },
    occurred_at: now(),
  };
  session.agent_events.push(event);
  session.updated_at = now();
  persist(session);
  return event;
}

export function addCall(sessionId: string, call: Call): Call | null {
  const session = sessions.get(sessionId);
  if (!session) return null;
  session.calls.push(call);
  session.updated_at = now();
  persist(session);
  return call;
}

export function ensureLiveCall(sessionId: string, leg: CallLeg): Call | null {
  const session = sessions.get(sessionId);
  if (!session) return null;
  const open = session.calls.find(
    (c) => c.provider === "deepgram" && c.leg === leg && c.status === "in_progress",
  );
  if (open) return open;
  return addCall(sessionId, {
    id: id("call"),
    session_id: sessionId,
    leg,
    provider: "deepgram",
    provider_call_id: null,
    status: "in_progress",
    recording_url: null,
    transcript_text: null,
  });
}

export function completeLiveCalls(sessionId: string) {
  const session = sessions.get(sessionId);
  if (!session) return;
  for (const call of session.calls) {
    if (call.provider === "deepgram" && call.status === "in_progress") {
      call.status = "completed";
    }
  }
  session.updated_at = now();
  persist(session);
}

export function addCallEvent(
  callId: string,
  sessionId: string,
  role: CallEvent["role"],
  text: string,
): CallEvent | null {
  const session = sessions.get(sessionId);
  if (!session) return null;
  const event: CallEvent = {
    id: id("ce"),
    call_id: callId,
    role,
    text,
    occurred_at: now(),
  };
  session.call_events.push(event);
  persist(session);
  return event;
}

export function attachSearch(sessionId: string, req: SearchRequest, res: SearchResponse) {
  const session = sessions.get(sessionId);
  if (!session) return;
  session.last_search = res;
  session.brief = { ...session.brief, ...req };
  session.status = "awaiting_pick";
  session.updated_at = now();
  addAgentEvent(
    sessionId,
    "search",
    `Searching ${req.q ? req.q + ", " : ""}${req.headcount} ${req.format}, ${req.max_commute_minutes} min ${req.mode}`,
  );
  addAgentEvent(
    sessionId,
    "ranked",
    `Ranked ${res.results.length} · ${res.rejected.length} ruled out`,
    { result_count: res.results.length, rejected_count: res.rejected.length },
  );
  persist(session);
}

export function listSessions() {
  return [...sessions.values()];
}

export function ensureDemoSession(): StoredSession {
  const existing = sessions.get("demo");
  if (existing) return existing;
  const ts = now();
  const session: StoredSession = {
    id: "demo",
    status: "awaiting_pick",
    planner_phone: null,
    venue_phone: "(415) 252-7966",
    brief: {
      scenario_id: "expo-30",
      headcount: 30,
      format: "seated",
      max_commute_minutes: 15,
      mode: "walk",
      q: "steak",
      origin: { address: "560 20th St, San Francisco, CA 94107", lat: 37.76055, lng: -122.3879 },
    },
    chosen_space_id: null,
    created_at: ts,
    updated_at: ts,
    last_search: null,
    calls: [
      {
        id: "call-demo-intake",
        session_id: "demo",
        leg: "intake",
        provider: "replay",
        provider_call_id: null,
        status: "completed",
        recording_url: null,
        transcript_text: null,
      },
    ],
    call_events: [],
    agent_events: [],
  };
  sessions.set("demo", session);
  persist(session);
  return session;
}
