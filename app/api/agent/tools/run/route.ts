import { NextResponse } from "next/server";
import { runAgentTool } from "@/lib/agent-tools";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    session_id?: string;
    name?: string;
    arguments?: Record<string, unknown>;
  };
  if (!body.name) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }
  try {
    const result = await runAgentTool(body.name, body.session_id, body.arguments ?? {});
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "tool failed" },
      { status: 400 },
    );
  }
}
