import { AgentSession, type AgentSessionConfig } from "@deepgram/agents";
import { runAgentTool } from "@/lib/agent-tools";
import { addCallEvent, ensureDemoSession, ensureLiveCall, getSession, updateSession } from "@/lib/store";
import { buildVoiceAgent } from "@/lib/voice-agent";
import type { CallLeg } from "@/lib/types";

export type VoiceProxyEvent =
  | { type: "audio"; b64: string }
  | { type: "user-started-speaking" }
  | { type: "agent-started-speaking" }
  | { type: "agent-audio-done" }
  | { type: "advance"; persona: CallLeg }
  | { type: "state"; state: string }
  | { type: "error"; message: string };

type Listener = (event: VoiceProxyEvent) => void;

type ProxyRow = {
  agent: AgentSession;
  persona: CallLeg;
  listeners: Set<Listener>;
  audioBuffer: string[];
  pendingAdvance: CallLeg | null;
  didCompleteVerify: boolean;
  hostSaidYes: boolean;
  advanceTimer: ReturnType<typeof setTimeout> | null;
};

const proxies = new Map<string, ProxyRow>();
const pending = new Map<string, Set<Listener>>();

function sessionOrDemo(sessionId: string) {
  return sessionId === "demo" ? ensureDemoSession() : getSession(sessionId);
}

function emit(row: ProxyRow, event: VoiceProxyEvent) {
  for (const listener of row.listeners) listener(event);
}

function parseArgs(raw: string | undefined) {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function queueAdvance(row: ProxyRow, to: unknown) {
  if (to !== "verify" && to !== "relay") return;
  row.pendingAdvance = to;
  if (row.advanceTimer) clearTimeout(row.advanceTimer);
  row.advanceTimer = setTimeout(() => flushAdvance(row), 6500);
}

function flushAdvance(row: ProxyRow) {
  if (row.advanceTimer) {
    clearTimeout(row.advanceTimer);
    row.advanceTimer = null;
  }
  const to = row.pendingAdvance;
  if (!to) return;
  row.pendingAdvance = null;
  emit(row, { type: "advance", persona: to });
}

export function subscribeVoice(sessionId: string, listener: Listener) {
  const row = proxies.get(sessionId);
  if (row) {
    row.listeners.add(listener);
    for (const b64 of row.audioBuffer) listener({ type: "audio", b64 });
    row.audioBuffer = [];
  } else {
    const waiters = pending.get(sessionId) ?? new Set<Listener>();
    waiters.add(listener);
    pending.set(sessionId, waiters);
  }
  return () => {
    proxies.get(sessionId)?.listeners.delete(listener);
    pending.get(sessionId)?.delete(listener);
  };
}

export async function startVoiceProxy(sessionId: string, persona: CallLeg) {
  const key = process.env.DEEPGRAM_API_KEY;
  if (!key) throw new Error("DEEPGRAM_API_KEY is not set");
  if (!sessionOrDemo(sessionId)) throw new Error("Session not found");

  await stopVoiceProxy(sessionId);

  const settings = buildVoiceAgent(persona, sessionId);
  const agent = new AgentSession({
    auth: { apiKey: key },
    agent: settings.agent as unknown as AgentSessionConfig["agent"],
    audio: settings.audio,
  });

  const row: ProxyRow = {
    agent,
    persona,
    listeners: pending.get(sessionId) ?? new Set(),
    audioBuffer: [],
    pendingAdvance: null,
    didCompleteVerify: false,
    hostSaidYes: false,
    advanceTimer: null,
  };
  pending.delete(sessionId);
  proxies.set(sessionId, row);

  agent.on("conversation-text", (msg) => {
    const stored = sessionOrDemo(sessionId);
    const call =
      stored?.calls.find((c) => c.provider === "deepgram" && c.status === "in_progress") ??
      ensureLiveCall(sessionId, persona);
    if (!call || !msg.content?.trim()) return;
    const text = msg.content.replace(/\*\*/g, "").replace(/^\s*[-•]\s+/gm, "").trim();
    if (
      persona === "verify" &&
      msg.role === "user" &&
      /\b(yes|yeah|yep|available|we can|confirmed|sounds good)\b/i.test(text)
    ) {
      row.hostSaidYes = true;
    }
    addCallEvent(call.id, sessionId, msg.role === "assistant" ? "agent" : "human", text);
  });

  agent.on("function-call-request", (msg) => {
    void (async () => {
      for (const fn of msg.functions ?? []) {
        const result = await runAgentTool(fn.name, sessionId, parseArgs(fn.arguments));
        if (result && typeof result === "object" && "advance" in result) {
          queueAdvance(row, (result as { advance?: unknown }).advance);
        }
        if (fn.name === "complete_verify") row.didCompleteVerify = true;
        agent.sendFunctionCallResponse(fn.id, fn.name, JSON.stringify(result));
      }
    })();
  });

  agent.on("audio", (chunk) => {
    const b64 = Buffer.from(chunk).toString("base64");
    if (row.listeners.size === 0) {
      row.audioBuffer.push(b64);
      if (row.audioBuffer.length > 80) row.audioBuffer.shift();
      return;
    }
    emit(row, { type: "audio", b64 });
  });
  agent.on("user-started-speaking", () => emit(row, { type: "user-started-speaking" }));
  agent.on("agent-started-speaking", () => emit(row, { type: "agent-started-speaking" }));
  agent.on("agent-audio-done", () => {
    emit(row, { type: "agent-audio-done" });
    if (row.persona === "verify" && row.hostSaidYes && !row.didCompleteVerify) {
      row.didCompleteVerify = true;
      void runAgentTool("complete_verify", sessionId, {}).then(() => {
        queueAdvance(row, "relay");
        flushAdvance(row);
      });
      return;
    }
    if (row.persona === "relay") {
      updateSession(sessionId, { status: "complete" });
    }
    flushAdvance(row);
  });
  agent.on("error", (msg) => {
    const message = typeof msg === "object" && msg && "message" in msg ? String(msg.message) : "Voice agent error";
    emit(row, { type: "error", message });
  });
  agent.on("sdk-error", (err) => emit(row, { type: "error", message: err.message }));
  agent.on("disconnected", (reason) => emit(row, { type: "state", state: `disconnected:${reason}` }));

  await agent.connect();
  emit(row, { type: "state", state: "connected" });
  return { ok: true as const, state: agent.state };
}

export function sendVoiceAudio(sessionId: string, pcm: ArrayBuffer) {
  const row = proxies.get(sessionId);
  if (!row) throw new Error("Voice is not connected");
  row.agent.sendAudio(pcm);
}

export function sendVoiceText(sessionId: string, text: string) {
  const row = proxies.get(sessionId);
  if (!row) throw new Error("Voice is not connected");
  row.agent.injectUserMessage(text);
}

export async function stopVoiceProxy(sessionId: string) {
  const row = proxies.get(sessionId);
  if (!row) return;
  if (row.advanceTimer) clearTimeout(row.advanceTimer);
  row.agent.disconnect();
  proxies.delete(sessionId);
}

export function voiceProxyState(sessionId: string) {
  return proxies.get(sessionId)?.agent.state ?? "idle";
}
