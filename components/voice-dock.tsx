"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { CallLeg } from "@/lib/types";
import { PLANNER_EMAIL } from "@/lib/planner-email";
import { cn } from "@/lib/cn";

const PERSONAS: { id: CallLeg; label: string }[] = [
  { id: "intake", label: "Intake" },
  { id: "verify", label: "Verify" },
  { id: "relay", label: "Relay" },
];

function floatTo16(input: Float32Array) {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

function downsample(input: Float32Array, fromRate: number, toRate: number) {
  if (fromRate === toRate) return input;
  const ratio = fromRate / toRate;
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) out[i] = input[Math.floor(i * ratio)] ?? 0;
  return out;
}

export function VoiceDock({
  sessionId,
  onRefresh,
  onReset,
}: {
  sessionId: string;
  onRefresh: () => void;
  onReset?: () => void;
}) {
  const [persona, setPersona] = useState<CallLeg>("intake");
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [email, setEmail] = useState(PLANNER_EMAIL);
  const [mode, setMode] = useState("mic off");

  const streamRef = useRef<MediaStream | null>(null);
  const captureRef = useRef<AudioContext | null>(null);
  const playRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextTimeRef = useRef(0);
  const eventsRef = useRef<EventSource | null>(null);
  const switchingRef = useRef(false);
  const liveRef = useRef(false);
  const emailRef = useRef(email);
  emailRef.current = email;
  liveRef.current = live;

  function stopPlayback() {
    for (const src of sourcesRef.current) {
      try {
        src.stop();
      } catch {
        /* already stopped */
      }
    }
    sourcesRef.current = [];
    nextTimeRef.current = 0;
  }

  function playChunk(b64: string) {
    const ctx = playRef.current;
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume();
    const raw = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const aligned = raw.byteOffset % 2 === 0 ? raw : raw.slice();
    const view = new Int16Array(aligned.buffer, aligned.byteOffset, Math.floor(aligned.byteLength / 2));
    const f32 = new Float32Array(view.length);
    for (let i = 0; i < view.length; i++) f32[i] = view[i] / 0x8000;
    const buf = ctx.createBuffer(1, f32.length, 24_000);
    buf.copyToChannel(f32, 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    const startAt = Math.max(ctx.currentTime, nextTimeRef.current);
    src.start(startAt);
    nextTimeRef.current = startAt + buf.duration;
    sourcesRef.current.push(src);
    src.onended = () => {
      sourcesRef.current = sourcesRef.current.filter((s) => s !== src);
    };
  }

  function teardownMedia() {
    processorRef.current?.disconnect();
    processorRef.current = null;
    void captureRef.current?.close();
    captureRef.current = null;
    void playRef.current?.close();
    playRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    eventsRef.current?.close();
    eventsRef.current = null;
    stopPlayback();
  }

  useEffect(() => () => teardownMedia(), []);

  useEffect(() => {
    void fetch(`/api/sessions/${sessionId}/voice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planner_email: PLANNER_EMAIL }),
    });
  }, [sessionId]);

  async function startMic() {
    if (streamRef.current) return;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    streamRef.current = stream;
    const capture = captureRef.current ?? new AudioContext();
    captureRef.current = capture;
    if (capture.state === "suspended") await capture.resume();
    const play = playRef.current ?? new AudioContext({ sampleRate: 24_000 });
    playRef.current = play;
    if (play.state === "suspended") await play.resume();
    const source = capture.createMediaStreamSource(stream);
    const processor = capture.createScriptProcessor(4096, 1, 1);
    processorRef.current = processor;
    processor.onaudioprocess = (event) => {
      if (!liveRef.current) return;
      const down = downsample(event.inputBuffer.getChannelData(0), capture.sampleRate, 16_000);
      const pcm = floatTo16(down);
      void fetch("/api/voice/audio", {
        method: "POST",
        headers: { "x-session-id": sessionId },
        body: pcm.buffer,
      });
    };
    const mute = capture.createGain();
    mute.gain.value = 0;
    source.connect(processor);
    processor.connect(mute);
    mute.connect(capture.destination);
  }

  function bindStream(events: EventSource) {
    events.onmessage = (msg) => {
      const data = JSON.parse(msg.data) as {
        type?: string;
        b64?: string;
        message?: string;
        state?: string;
        persona?: CallLeg;
      };
      if (data.type === "audio" && data.b64) playChunk(data.b64);
      if (data.type === "user-started-speaking") {
        stopPlayback();
        setMode("listening");
      }
      if (data.type === "agent-started-speaking") setMode("speaking");
      if (data.type === "error") setErr(data.message ?? "Voice error");
      if (data.type === "state" && data.state) setMode(data.state);
      if (data.type === "advance" && data.persona) {
        void switchLeg(data.persona);
      }
    };
  }

  async function connectPersona(next: CallLeg) {
    eventsRef.current?.close();
    const events = new EventSource(`/api/voice/stream?session_id=${sessionId}`);
    eventsRef.current = events;
    bindStream(events);

    await fetch(`/api/sessions/${sessionId}/voice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        persona: next,
        action: "start",
        planner_email: emailRef.current || undefined,
      }),
    });

    const res = await fetch("/api/voice/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId, persona: next }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) throw new Error(json.error ?? "Could not start Deepgram");
  }

  async function switchLeg(next: CallLeg) {
    if (switchingRef.current || !liveRef.current) return;
    switchingRef.current = true;
    setBusy(true);
    setErr(null);
    try {
      stopPlayback();
      setPersona(next);
      setMode(next === "verify" ? "calling venue…" : "calling you back…");
      await fetch("/api/voice/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId }),
      });
      if (!playRef.current) playRef.current = new AudioContext({ sampleRate: 24_000 });
      await connectPersona(next);
      onRefresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not switch leg");
    } finally {
      switchingRef.current = false;
      setBusy(false);
    }
  }

  async function hangUp() {
    teardownMedia();
    setLive(false);
    setMode("mic off");
    await fetch("/api/voice/disconnect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId }),
    });
    await fetch(`/api/sessions/${sessionId}/voice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ persona, action: "stop" }),
    });
    onRefresh();
  }

  async function talk() {
    setErr(null);
    setBusy(true);
    try {
      if (live) {
        await hangUp();
        return;
      }
      const play = playRef.current ?? new AudioContext({ sampleRate: 24_000 });
      playRef.current = play;
      if (play.state === "suspended") await play.resume();
      await startMic();
      await connectPersona(persona);
      setLive(true);
      setMode(persona === "intake" ? "say yo Twin" : "listening");
      onRefresh();
    } catch (error) {
      teardownMedia();
      setLive(false);
      setErr(error instanceof Error ? error.message : "Could not start voice");
    } finally {
      setBusy(false);
    }
  }

  async function sendText() {
    const text = draft.trim();
    if (!text || !live) return;
    setDraft("");
    await fetch("/api/voice/text", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId, text }),
    });
  }

  async function saveEmail() {
    if (!email.includes("@")) return;
    await fetch(`/api/sessions/${sessionId}/voice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planner_email: email }),
    });
  }

  async function resetTake() {
    if (live) await hangUp();
    onReset?.();
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Link href="/" className="btn-secondary flex h-8 flex-1 items-center justify-center text-[11px]">
          Home
        </Link>
        <button
          type="button"
          onClick={() => void resetTake()}
          disabled={busy}
          className="btn-secondary h-8 flex-1 text-[11px]"
        >
          Reset
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {PERSONAS.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={live}
            onClick={() => setPersona(p.id)}
            className={cn(
              "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest",
              persona === p.id ? "bg-accent text-white" : "bg-white/70 text-muted hover:text-ink",
            )}
          >
            {p.label}
          </button>
        ))}
        <span className="ml-auto text-[10px] font-medium uppercase tracking-widest text-muted-2">
          {mode}
        </span>
      </div>
      <input
        type="email"
        className="field-input h-8 text-xs"
        placeholder="Email for the hold update"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        onBlur={() => void saveEmail()}
      />
      <button
        type="button"
        onClick={() => void talk()}
        disabled={busy}
        className={cn("btn-primary h-9 w-full text-xs", live && "bg-trust-call hover:bg-trust-call")}
      >
        {busy ? "Connecting…" : live ? "Hang up" : "Talk"}
      </button>
      {live && persona === "intake" && mode !== "speaking" && (
        <p className="text-[11px] text-ink-2">Say <span className="font-semibold">yo Twin</span> to wake it.</p>
      )}
      {live && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void sendText();
          }}
        >
          <input
            className="field-input h-8 text-xs"
            placeholder="Type if the mic is quiet"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="btn-secondary h-8 px-3 text-[11px]">
            Send
          </button>
        </form>
      )}
      {err && <p className="text-[11px] text-danger">{err}</p>}
      <p className="text-[10px] leading-relaxed text-muted-2">
        Twin: intake → calls the restaurant → emails a hold update. Not a booking. Phone dial is later.
      </p>
    </div>
  );
}
