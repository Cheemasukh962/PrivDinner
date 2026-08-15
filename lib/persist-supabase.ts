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
