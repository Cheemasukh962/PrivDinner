import { createClient } from "@supabase/supabase-js";
import { supabaseConfigured } from "@/lib/persist";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: string) {
  return UUID.test(value);
}

type MirrorSession = {
  id: string;
  status: string;
  planner_phone: string | null;
  venue_phone: string | null;
  brief: object;
  chosen_space_id: string | null;
  updated_at: string;
  agent_events: { id: string; kind: string; payload: object; occurred_at: string }[];
};

export async function mirrorSessionToSupabase(session: MirrorSession) {
  if (!supabaseConfigured()) return;
  if (!isUuid(session.id)) return;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { error: sessionError } = await sb.from("sessions").upsert({
    id: session.id,
    status: session.status,
    planner_phone: session.planner_phone,
    venue_phone: session.venue_phone,
    brief: { ...(session.brief as Record<string, unknown>), chosen_space_id: session.chosen_space_id },
    chosen_space_id: null,
    updated_at: session.updated_at,
  });
  if (sessionError) {
    console.warn("supabase session mirror failed", sessionError.message);
    return;
  }

  const events = session.agent_events.filter((e) => isUuid(e.id));
  if (events.length) {
    const { error } = await sb.from("agent_events").upsert(
      events.map((e) => ({
        id: e.id,
        session_id: session.id,
        kind: e.kind,
        payload: e.payload,
        occurred_at: e.occurred_at,
      })),
    );
    if (error) console.warn("supabase agent_events mirror failed", error.message);
  }
}

export async function loadSessionFromSupabase(sessionId: string) {
  if (!supabaseConfigured() || !isUuid(sessionId)) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: row, error } = await sb.from("sessions").select("*").eq("id", sessionId).maybeSingle();
  if (error || !row) return null;
  const { data: events } = await sb
    .from("agent_events")
    .select("*")
    .eq("session_id", sessionId)
    .order("occurred_at", { ascending: true });
  const brief = (row.brief ?? {}) as Record<string, unknown>;
  return {
    id: row.id as string,
    status: row.status as string,
    planner_phone: (row.planner_phone as string | null) ?? null,
    venue_phone: (row.venue_phone as string | null) ?? null,
    brief,
    chosen_space_id: (typeof brief.chosen_space_id === "string" ? brief.chosen_space_id : null) as string | null,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    last_search: null,
    calls: [],
    call_events: [],
    agent_events: (events ?? []).map((e) => ({
      id: e.id as string,
      session_id: e.session_id as string,
      kind: e.kind as string,
      payload: (e.payload ?? {}) as Record<string, unknown>,
      occurred_at: e.occurred_at as string,
    })),
  };
}
