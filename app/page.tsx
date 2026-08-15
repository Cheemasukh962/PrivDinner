"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AgentProcess } from "@/components/agent-process";
import { AppShell } from "@/components/app-shell";
import { PLANNER_EMAIL } from "@/lib/planner-email";
import { SCENARIOS } from "@/lib/scenarios";
import type { ScenarioId, SearchResponse } from "@/lib/types";

const CHIPS: { id: ScenarioId; label: string; tint: string }[] = [
  { id: "times-square-50", label: "Times Square · 50 · 20 min", tint: "chip-sky" },
  { id: "salesforce-30", label: "Salesforce Tower · 30 · 15 min", tint: "chip-lake" },
  { id: "waikiki-200", label: "Waikiki reception · 200 · 15 min", tint: "chip-granite" },
  { id: "expo-30", label: "Expo dinner · 30 · 15 min walk", tint: "chip-pine" },
  { id: "expo-200", label: "SF afterparty · 200 · 15 min walk", tint: "chip-dusk" },
];

async function readJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) {
    throw new Error(
      res.status >= 500
        ? `Server error ${res.status}. Search chips should work after redeploy; Talk on Vercel still needs a long-lived server — use localhost for voice.`
        : "Empty response from the server.",
    );
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Server returned non-JSON (${res.status}).`);
  }
}

export default function HomePage() {
  const router = useRouter();
  const [origin, setOrigin] = useState("");
  const [headcount, setHeadcount] = useState("30");
  const [format, setFormat] = useState<"seated" | "reception">("seated");
  const [maxMinutes, setMaxMinutes] = useState("15");
  const [mode, setMode] = useState<"walk" | "drive">("walk");
  const [phone, setPhone] = useState("");
  const [callOpen, setCallOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runAndGo(payload: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await readJson<SearchResponse & { error?: string }>(res);
      if (!res.ok) throw new Error(json.error ?? "Search failed");
      sessionStorage.setItem("pdf_search_results", JSON.stringify(json));
      router.push("/results");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      setBusy(false);
    }
  }

  async function onSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!origin || !headcount) return;
    const geo = await fetch("/api/geocode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: origin }),
    });
    const place = await readJson<{ error?: string; label?: string; lat?: number; lng?: number }>(geo);
    if (!geo.ok) {
      setError(place.error ?? "Could not geocode that address. Try a scenario chip.");
      return;
    }
    await runAndGo({
      origin: { address: place.label, lat: place.lat, lng: place.lng },
      headcount: Number(headcount),
      format,
      max_commute_minutes: Number(maxMinutes) || 15,
      mode,
    });
  }

  async function startLiveSession(requirePhone: boolean) {
    if (requirePhone && !phone) return;
    setBusy(true);
    setError(null);
    try {
      let brief: Record<string, unknown> = {};
      if (origin) {
        const geo = await fetch("/api/geocode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: origin }),
        });
        const place = await readJson<{
          error?: string;
          label?: string;
          lat?: number;
          lng?: number;
        }>(geo);
        if (geo.ok) {
          brief = {
            origin: { address: place.label, lat: place.lat, lng: place.lng },
            headcount: Number(headcount) || 30,
            format,
            max_commute_minutes: Number(maxMinutes) || 15,
            mode,
            planner_email: PLANNER_EMAIL,
          };
        }
      }
      const res = await fetch("/api/calls/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          live_voice: true,
          to_phone: phone || undefined,
          brief,
        }),
      });
      const json = await readJson<{ error?: string; session_id?: string }>(res);
      if (!res.ok) throw new Error(json.error ?? "Could not start session");
      router.push(`/live/${json.session_id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start voice");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <main className="flex w-full flex-col items-center px-6 pb-16 pt-10 sm:px-12 sm:pt-14">
        <div className="w-full max-w-2xl space-y-8">
          <div className="space-y-3 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-2">
              Research · not a booking engine
            </p>
            <h1 className="text-balance text-3xl font-semibold tracking-tight text-ink sm:text-[40px] sm:leading-tight">
              Private rooms, ranked with trust
            </h1>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-muted">
              Rank rooms for 30–200 people. Every capacity and price is a claim with a trust
              label — Verified, Likely, or Needs a call. On the dashboard, say{" "}
              <span className="font-medium text-ink">yo Twin</span> — it takes the brief, plays
              the venue call, then emails a hold update. Not a booking.
            </p>
          </div>

          <AgentProcess variant="strip" />

          <form onSubmit={onSearch} className="glass space-y-6 p-6 sm:p-8">
            <label className="block space-y-2">
              <span className="text-sm font-medium text-ink-2">Starting from</span>
              <input
                className="field-input"
                placeholder="Address or point of interest"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                data-testid="input-origin"
              />
            </label>

            <div className="grid grid-cols-2 gap-4">
              <label className="space-y-2">
                <span className="text-sm font-medium text-ink-2">Headcount</span>
                <input
                  type="number"
                  min={1}
                  className="field-input"
                  value={headcount}
                  onChange={(e) => setHeadcount(e.target.value)}
                  data-testid="input-headcount"
                />
              </label>
              <div className="space-y-2">
                <span className="text-sm font-medium text-ink-2">Format</span>
                <div className="seg-track">
                  {(["seated", "reception"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFormat(f)}
                      data-on={format === f}
                      className="seg-btn"
                    >
                      {f === "seated" ? "Seated" : "Reception"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-sm font-medium text-ink-2">Commute limit</span>
              <div className="flex gap-2">
                <input
                  type="number"
                  className="field-input w-24 text-center"
                  value={maxMinutes}
                  onChange={(e) => setMaxMinutes(e.target.value)}
                />
                <div className="seg-track flex-1">
                  {(["walk", "drive"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      data-on={mode === m}
                      className="seg-btn capitalize"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[11px] text-muted-2">Walking is the default and is always disclosed.</p>
            </div>

            {error && <p className="text-sm text-danger">{error}</p>}

            <div className="flex gap-3 border-t border-[var(--hairline)] pt-4">
              <button
                type="submit"
                disabled={busy || !origin || !headcount}
                data-testid="button-search"
                className="btn-primary flex-1"
              >
                {busy ? "Searching…" : "Find rooms"}
              </button>
              <button
                type="button"
                onClick={() => void startLiveSession(false)}
                disabled={busy}
                className="btn-secondary"
              >
                Talk on the dashboard
              </button>
            </div>
            <button
              type="button"
              onClick={() => setCallOpen((v) => !v)}
              className="text-xs font-medium text-muted underline"
            >
              Save a number for later
            </button>

            {callOpen && (
              <div className="glass-inset space-y-3 p-4">
                <p className="text-sm text-ink-2">
                  Stores the number for a later phone dial. Opens dashboard voice now — we are not
                  calling your phone yet. Expo replay stays at{" "}
                  <a className="text-accent underline" href="/live/demo">
                    /live/demo
                  </a>
                  .
                </p>
                <input
                  type="tel"
                  placeholder="Phone number"
                  className="field-input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => void startLiveSession(true)}
                  disabled={!phone || busy}
                  className="btn-primary h-11 w-full text-sm"
                >
                  Open dashboard voice
                </button>
              </div>
            )}
          </form>

          <div className="space-y-4">
            <p className="text-center text-xs font-medium uppercase tracking-wider text-muted-2">
              Or try a scenario
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {CHIPS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  disabled={busy}
                  onClick={() => runAndGo({ scenario_id: s.id, q: s.id === "expo-30" ? "steak" : undefined })}
                  className={`chip ${s.tint}`}
                  title={SCENARIOS[s.id].blurb}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    </AppShell>
  );
}
