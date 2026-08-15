import { NextResponse } from "next/server";
import { cacheSession, ensureDemoSession, getSession } from "@/lib/store";
import { runSearch } from "@/lib/search";
import { attachSearch } from "@/lib/store";
import { replayEvents } from "@/lib/replay";
import { loadSessionFromSupabase } from "@/lib/persist-supabase";
import type { StoredSession } from "@/lib/store";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  let session: StoredSession | null = id === "demo" ? ensureDemoSession() : getSession(id);
  if (!session && id !== "demo") {
    const remote = await loadSessionFromSupabase(id);
    if (remote) session = cacheSession(remote as StoredSession);
  }
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  if (id === "demo" && !session.last_search) {
    const result = runSearch({ scenario_id: "expo-30", q: "steak" });
    attachSearch("demo", result.query, result);
    session.call_events = replayEvents("call-demo-intake");
  }
  return NextResponse.json(session);
}
