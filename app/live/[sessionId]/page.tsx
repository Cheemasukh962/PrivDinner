"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { ResultCard } from "@/components/result-card";
import { toCard, toRejectedRow } from "@/lib/cards";
import { briefSlots } from "@/lib/dashboard";
import type { StoredSession } from "@/lib/store";
import { cn } from "@/lib/cn";

type Tab = "brief" | "results" | "log";

export default function LiveSessionPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [session, setSession] = useState<StoredSession | null>(null);
  const [tab, setTab] = useState<Tab>("brief");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const res = await fetch(`/api/sessions/${sessionId}`);
      if (!res.ok || cancelled) return;
      const json = (await res.json()) as StoredSession;
      setSession(json);
      if (json.last_search) setTab("results");
    }
    load();
    const t = setInterval(load, 2500);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [sessionId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [session?.call_events.length]);

  const brief = useMemo(() => briefSlots(session?.brief ?? {}), [session?.brief]);
  const cards = (session?.last_search?.results ?? []).slice(0, 5).map((r, i) =>
    toCard(r, i + 1, session?.chosen_space_id),
  );
  const rejected = (session?.last_search?.rejected ?? []).map(toRejectedRow);
  const isVenueLeg = session?.status === "verify";

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white">
      <header className="z-20 flex h-12 shrink-0 items-center justify-between border-b border-zinc-100 bg-white px-5">
        <div className="flex items-center gap-3">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <span className="text-xs font-semibold tracking-wide text-zinc-700">Live</span>
          <span className="text-zinc-200">·</span>
          <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
            Leg: {session?.status === "verify" ? "Venue call" : session?.status === "relay" ? "Relay" : "Intake"}
          </span>
        </div>
        <div className="text-xs font-medium tracking-wide text-zinc-400">
          {brief.headcount ? `${brief.headcount} ${session?.brief.format ?? "seated"}` : "Briefing…"}
          {brief.commute ? ` · ${brief.commute}` : ""}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex w-1/2 flex-col border-r border-zinc-100 bg-[#F9FAFB] max-md:w-full max-md:max-h-[40vh] md:max-h-none">
          <div className="shrink-0 border-b border-zinc-100 px-5 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
              Transcript
            </p>
          </div>
          <div ref={scrollRef} className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
            {!session?.call_events.length ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-zinc-400">
                <div className="h-3 w-3 animate-pulse rounded-full bg-zinc-200" />
                Waiting for the call to connect…
              </div>
            ) : (
              session.call_events.map((evt) => (
                <TranscriptBubble
                  key={evt.id}
                  role={evt.role}
                  text={evt.text}
                  isVenueLeg={isVenueLeg}
                />
              ))
            )}
          </div>
          <div className="relative shrink-0 overflow-hidden border-t border-zinc-100 px-5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-700">
              Replay · voice agent is Phase 3
            </p>
          </div>
        </div>

        <div className="flex w-1/2 flex-col bg-white max-md:w-full">
          <div className="flex shrink-0 gap-5 border-b border-zinc-100 px-5">
            {(["brief", "results", "log"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cn(
                  "border-b-2 py-3 text-[11px] font-semibold uppercase tracking-widest",
                  tab === t
                    ? "border-zinc-900 text-zinc-900"
                    : "border-transparent text-zinc-400 hover:text-zinc-600",
                )}
              >
                {t === "results" ? `Results (${cards.length})` : t}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {tab === "brief" && (
              <table className="w-full px-5 text-sm">
                <tbody>
                  {(
                    [
                      ["Where", brief.where],
                      ["Headcount", brief.headcount != null ? String(brief.headcount) : null],
                      ["Format", brief.format],
                      ["Commute", brief.commute],
                      ["Cuisine / vibe", brief.cuisineVibe],
                      ["Date", brief.date],
                    ] as const
                  ).map(([label, value]) => (
                    <tr key={label} className="border-b border-zinc-50">
                      <td className="w-2/5 px-5 py-3.5 align-top text-xs font-medium text-zinc-400">
                        {label}
                      </td>
                      <td className="px-5 py-3.5 align-top text-sm font-medium text-zinc-800">
                        {value ?? <span className="font-light text-zinc-300">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === "results" && (
              <div className="space-y-2 px-5 py-4">
                {cards.map((card) => (
                  <ResultCard
                    key={card.venueId}
                    card={card}
                    href={`/venues/${card.venueId}?space=${card.spaceId}&session=${sessionId}`}
                  />
                ))}
                {rejected.length > 0 && (
                  <details className="rounded-xl border border-zinc-100">
                    <summary className="cursor-pointer px-4 py-3 text-xs font-medium text-zinc-400">
                      {rejected.length} considered and ruled out
                    </summary>
                    <ul className="space-y-2 px-4 pb-3">
                      {rejected.map((rej, i) => (
                        <li key={`${rej.id}-${i}`} className="flex justify-between text-xs">
                          <span className="font-medium text-zinc-700">{rej.name}</span>
                          <span className="text-zinc-400">{rej.reason}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            )}

            {tab === "log" && (
              <div className="px-5 py-4">
                {!session?.agent_events.length ? (
                  <p className="text-xs italic text-zinc-400">Agent is starting up…</p>
                ) : (
                  [...session.agent_events].reverse().map((evt) => (
                    <div key={evt.id} className="flex gap-4 border-b border-zinc-50 py-3 last:border-0">
                      <span className="shrink-0 pt-0.5 font-mono text-[10px] tabular-nums text-zinc-300">
                        {new Date(evt.occurred_at).toLocaleTimeString([], {
                          hour12: false,
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </span>
                      <span className="text-xs text-zinc-600">
                        {typeof evt.payload.text === "string" ? evt.payload.text : evt.kind}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function TranscriptBubble({
  role,
  text,
  isVenueLeg,
}: {
  role: "agent" | "human" | "system";
  text: string;
  isVenueLeg: boolean;
}) {
  if (role === "system") {
    return (
      <div className="my-2 flex justify-center">
        <span className="rounded-full bg-zinc-100 px-3 py-1 text-[11px] italic text-zinc-400">
          {text}
        </span>
      </div>
    );
  }
  const isAgent = role === "agent";
  return (
    <div className={`flex max-w-[84%] flex-col ${isAgent ? "items-start self-start" : "ml-auto items-end self-end"}`}>
      <span className="mb-1 px-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
        {isAgent ? "Agent" : isVenueLeg ? "Venue" : "You"}
      </span>
      <div
        className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
          isAgent
            ? "rounded-tl-sm border border-zinc-200 bg-white text-zinc-800 shadow-[0_1px_4px_rgba(0,0,0,0.06)]"
            : "rounded-tr-sm bg-zinc-900 text-white"
        }`}
      >
        {text}
      </div>
    </div>
  );
}
