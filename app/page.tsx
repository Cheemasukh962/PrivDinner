"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SCENARIOS } from "@/lib/scenarios";
import type { ScenarioId, SearchResponse } from "@/lib/types";

const CHIPS: { id: ScenarioId; label: string }[] = [
  { id: "times-square-50", label: "Times Square · 50 · 20 min" },
  { id: "salesforce-30", label: "Salesforce Tower · 30 · 15 min" },
  { id: "waikiki-200", label: "Waikiki reception · 200 · 15 min" },
  { id: "expo-30", label: "Expo dinner · 30 · 15 min walk" },
  { id: "expo-200", label: "Expo afterparty · 200 · 15 min walk" },
];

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
      const json = (await res.json()) as SearchResponse & { error?: string };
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
    const place = await geo.json();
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

  async function onCall() {
    if (!phone) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/calls/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to_phone: phone }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not start session");
      router.push(`/live/${json.session_id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Call failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-[100dvh] w-full flex-col items-center justify-center p-6 sm:p-12">
      <div className="w-full max-w-lg space-y-10">
        <div className="space-y-3 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
            Research · not a booking engine
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">
            Private Dining Finder
          </h1>
          <p className="text-sm text-zinc-500">
            Rank rooms for 30–200 people. Every capacity and price is a claim with a trust label.
          </p>
        </div>

        <form
          onSubmit={onSearch}
          className="space-y-6 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm sm:p-8"
        >
          <label className="block space-y-2">
            <span className="text-sm font-medium text-zinc-700">Starting from</span>
            <input
              className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm outline-none focus:border-zinc-400"
              placeholder="Address or point of interest"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              data-testid="input-origin"
            />
          </label>

          <div className="grid grid-cols-2 gap-4">
            <label className="space-y-2">
              <span className="text-sm font-medium text-zinc-700">Headcount</span>
              <input
                type="number"
                min={1}
                className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm outline-none focus:border-zinc-400"
                value={headcount}
                onChange={(e) => setHeadcount(e.target.value)}
                data-testid="input-headcount"
              />
            </label>
            <div className="space-y-2">
              <span className="text-sm font-medium text-zinc-700">Format</span>
              <div className="flex h-11 rounded-md border border-zinc-200 bg-zinc-50 p-1">
                {(["seated", "reception"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={`flex-1 rounded-sm text-sm font-medium ${
                      format === f ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"
                    }`}
                  >
                    {f === "seated" ? "Seated" : "Reception"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-sm font-medium text-zinc-700">Commute limit</span>
            <div className="flex gap-2">
              <input
                type="number"
                className="h-11 w-24 rounded-lg border border-zinc-200 text-center text-sm outline-none"
                value={maxMinutes}
                onChange={(e) => setMaxMinutes(e.target.value)}
              />
              <div className="flex h-11 flex-1 rounded-md border border-zinc-200 bg-zinc-50 p-1">
                {(["walk", "drive"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`flex-1 rounded-sm text-sm font-medium capitalize ${
                      mode === m ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-zinc-400">Walking is the default and is always disclosed.</p>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex gap-3 border-t border-zinc-100 pt-4">
            <button
              type="submit"
              disabled={busy || !origin || !headcount}
              data-testid="button-search"
              className="h-12 flex-1 rounded-xl bg-zinc-900 text-base font-medium text-white hover:bg-zinc-800"
            >
              {busy ? "Searching…" : "Find rooms"}
            </button>
            <button
              type="button"
              onClick={() => setCallOpen((v) => !v)}
              className="h-12 rounded-xl border border-zinc-200 px-5 text-sm font-medium text-zinc-800"
            >
              Call me instead
            </button>
          </div>

          {callOpen && (
            <div className="space-y-3 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
              <p className="text-sm text-zinc-600">
                Opens the live dashboard. Voice dialing is Phase 3 — today this runs the Expo dinner replay.
              </p>
              <input
                type="tel"
                placeholder="Phone number"
                className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <button
                type="button"
                onClick={onCall}
                disabled={!phone || busy}
                className="h-11 w-full rounded-lg bg-zinc-900 text-sm font-medium text-white"
              >
                Start session
              </button>
            </div>
          )}
        </form>

        <div className="space-y-4">
          <p className="text-center text-xs font-medium uppercase tracking-wider text-zinc-400">
            Or try a scenario
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {CHIPS.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={busy}
                onClick={() => runAndGo({ scenario_id: s.id, q: s.id === "expo-30" ? "steak" : undefined })}
                className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-800 shadow-sm hover:border-zinc-300"
                title={SCENARIOS[s.id].blurb}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
