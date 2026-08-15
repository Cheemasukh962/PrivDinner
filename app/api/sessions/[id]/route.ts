import { NextResponse } from "next/server";
import { ensureDemoSession, getSession } from "@/lib/store";
import { runSearch } from "@/lib/search";
import { attachSearch } from "@/lib/store";
import { replayEvents } from "@/lib/replay";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = id === "demo" ? ensureDemoSession() : getSession(id);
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
