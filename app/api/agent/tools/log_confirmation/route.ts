import { NextResponse } from "next/server";
import { runAgentTool } from "@/lib/agent-tools";

export async function POST(req: Request) {
  const body = (await req.json()) as Record<string, unknown>;
  const sessionId = typeof body.session_id === "string" ? body.session_id : undefined;
  return NextResponse.json(await runAgentTool("log_confirmation", sessionId, body));
}
