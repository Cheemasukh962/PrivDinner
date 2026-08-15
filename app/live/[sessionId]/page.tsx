"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AgentOverview } from "@/components/agent-overview";
import { AgentProcess } from "@/components/agent-process";
import { AudioPlayer } from "@/components/audio-player";
import { ResultCard } from "@/components/result-card";
import { toCard, toRejectedRow } from "@/lib/cards";
import { briefSlots, DASHBOARD_TABS } from "@/lib/dashboard";
import { supabaseBrowser } from "@/lib/supabase-browser";
import type { StoredSession } from "@/lib/store";
import type { MailResult } from "@/lib/email";
import { PLANNER_EMAIL } from "@/lib/planner-email";
import { cn } from "@/lib/cn";

const VoiceDock = dynamic(() => import("@/components/voice-dock").then((m) => m.VoiceDock), {
  ssr: false,
  loading: () => <p className="text-[11px] text-muted-2">Loading voice…</p>,
});

type Tab = (typeof DASHBOARD_TABS)[number];

function tabLabel(t: Tab, resultCount: number) {
  if (t === "overview") return "Agent overview";
  if (t === "results") return `Results (${resultCount})`;
  if (t === "brief") return "Brief";
  return "Log";
}

export default function LiveSessionPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [session, setSession] = useState<StoredSession | null>(null);
  const [tab, setTab] = useState<Tab>("brief");
  const [notifyEmail, setNotifyEmail] = useState(PLANNER_EMAIL);
  const [mail, setMail] = useState<MailResult | null>(null);
  const [dockKey, setDockKey] = useState(0);
  const [resetting, setResetting] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const didInitTab = useRef(false);
  const sawSearch = useRef(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/sessions/${sessionId}`);
    if (!res.ok) return;
    const json = (await res.json()) as StoredSession;
    setSession(json);
    if (!didInitTab.current) {
      didInitTab.current = true;
      if (json.last_search) {
        sawSearch.current = true;
        setTab("results");
      }
    } else if (json.last_search && !sawSearch.current) {
      sawSearch.current = true;
      setTab("results");
    }
  }, [sessionId]);

  useEffect(() => {
    let cancelled = false;
    void load().then(() => {
      if (cancelled) return;
    });
    const sb = supabaseBrowser();
    const channel = sb
      ?.channel(`session:${sessionId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sessions", filter: `id=eq.${sessionId}` },
        () => {
          void load();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "agent_events", filter: `session_id=eq.${sessionId}` },
        () => {
          void load();
        },
      )
      .subscribe();
    const t = setInterval(() => {
      void load();
    }, sb ? 8000 : 2500);
    return () => {
      cancelled = true;
      clearInterval(t);
      if (sb && channel) void sb.removeChannel(channel);
    };
  }, [load, sessionId]);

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

  async function resetDashboard() {
    if (resetting) return;
    setResetting(true);
    try {
      await fetch("/api/voice/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId }),
      });
      await fetch(`/api/sessions/${sessionId}/reset`, { method: "POST" });
      setMail(null);
      setTab("brief");
      sawSearch.current = false;
      didInitTab.current = false;
      setDockKey((k) => k + 1);
      await load();
    } finally {
      setResetting(false);
    }
  }

  async function emailShortlist() {
    if (!notifyEmail || !session?.last_search) return;
    const lines = [
      "Private Dining Finder — shortlist copy.",
      "This is research, not a reservation. Request a hold and a written quote from a venue page.",
      "",
      `${brief.headcount ?? ""} ${session.brief.format ?? "seated"} · ${brief.commute ?? ""}`,
      brief.where ? `From ${brief.where}` : "",
      "",
      ...cards.map(
        (c) =>
          `${String(c.rank).padStart(2, "0")}. ${c.venueName} / ${c.fitLine} · ${c.commuteChip} · ${c.trustCopy}`,
      ),
    ].filter((l) => l !== undefined);
    const res = await fetch("/api/notify/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: notifyEmail,
        subject: "Inquiry shortlist — not a booking",
        body: lines.join("\n"),
      }),
    });
    setMail(await res.json());
  }
  const live = session ? !["complete", "failed"].includes(session.status) : true;

  return (
    <div className="flex h-[100dvh] w-full flex-col gap-3 overflow-hidden p-3 max-md:gap-2 max-md:p-2">
      <header className="glass glass-tight z-20 flex h-14 shrink-0 items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" className="btn-tiny h-8 px-3 text-[11px] uppercase tracking-widest">
            Home
          </Link>
          {live ? (
            <span className="pulse-dot shrink-0" aria-hidden>
              <i />
            </span>
          ) : (
            <span className="h-2 w-2 shrink-0 rounded-full bg-trust-verified" />
          )}
          <span className="text-xs font-semibold tracking-wide text-ink">
            {live ? "Live" : session?.status === "failed" ? "Stopped" : "Complete"}
          </span>
          <span className="hidden text-[var(--hairline-strong)] sm:inline">·</span>
          <div className="min-w-0">
            <AgentProcess status={session?.status} variant="rail" />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden text-xs font-medium tracking-wide text-muted lg:block">
            {brief.headcount ? `${brief.headcount} ${session?.brief.format ?? "seated"}` : "Briefing…"}
            {brief.commute ? ` · ${brief.commute}` : ""}
          </div>
          <button
            type="button"
            onClick={() => void resetDashboard()}
            disabled={resetting}
            className="btn-tiny h-8 px-3 text-[11px] uppercase tracking-widest"
          >
            {resetting ? "Resetting…" : "Reset"}
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row md:gap-3">
        <div className="glass flex max-h-[40vh] w-full flex-col overflow-hidden max-md:rounded-[20px] md:max-h-none md:w-1/2">
          <div className="shrink-0 border-b border-[var(--hairline)] px-5 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-2">
              Transcript
            </p>
          </div>
          <div ref={scrollRef} className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
            {!session?.call_events.length ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted">
                <div className="h-3 w-3 animate-pulse rounded-full bg-accent/40" />
                Tap Talk, then say yo Twin. This is dashboard voice — not a phone call.
              </div>
            ) : (
              session.call_events.map((evt) => (
                <TranscriptBubble
                  key={evt.id}
                  role={evt.role}
                  text={evt.text}
                  isVenueLeg={
                    session.calls.find((c) => c.id === evt.call_id)?.leg === "verify"
                  }
                />
              ))
            )}
          </div>
          <div className="relative shrink-0 space-y-2 overflow-hidden border-t border-[var(--hairline)] px-5 py-3">
            <VoiceDock
              key={dockKey}
              sessionId={sessionId}
              onRefresh={() => void load()}
              onReset={() => void resetDashboard()}
            />
            <AudioPlayer src={session?.calls.find((c) => c.recording_url)?.recording_url} />
            <p className="text-[10px] font-semibold uppercase tracking-widest text-trust-verified">
              {process.env.NEXT_PUBLIC_SUPABASE_URL
                ? "Realtime on"
                : "File-backed session · Realtime when Supabase keys are set"}
            </p>
          </div>
        </div>

        <div className="glass mt-2 flex min-h-0 w-full flex-1 flex-col overflow-hidden max-md:rounded-[20px] md:mt-0 md:w-1/2">
          <div className="shrink-0 px-4 pt-3">
            <div className="tab-track">
              {DASHBOARD_TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  data-on={tab === t}
                  data-testid={`tab-${t}`}
                  className={cn("tab-btn", t === "overview" && "min-w-0")}
                >
                  {tabLabel(t, cards.length)}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {tab === "overview" && <AgentOverview session={session} />}

            {tab === "brief" && (
              <table className="w-full text-sm">
                <tbody>
                  {(
                    [
                      ["Where", brief.where],
                      ["Headcount", brief.headcount != null ? String(brief.headcount) : null],
                      ["Format", brief.format],
                      ["Commute", brief.commute],
                      ["Cuisine / vibe", brief.cuisineVibe],
                      ["Date", brief.date],
                      ["Email", brief.email],
                    ] as const
                  ).map(([label, value]) => (
                    <tr key={label} className="border-b border-[var(--hairline)]">
                      <td className="w-2/5 px-5 py-3.5 align-top text-xs font-medium text-muted">
                        {label}
                      </td>
                      <td className="px-5 py-3.5 align-top text-sm font-medium text-ink">
                        {value ?? <span className="font-light text-muted-2">—</span>}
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
                {cards.length > 0 && (
                  <div className="glass-inset space-y-2 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-2">
                      Email me this shortlist
                    </p>
                    <input
                      type="email"
                      className="field-input h-10"
                      placeholder="you@email.com"
                      value={notifyEmail}
                      onChange={(e) => setNotifyEmail(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={emailShortlist}
                      disabled={!notifyEmail}
                      className="btn-primary h-10 w-full text-xs"
                    >
                      Email the rooms
                    </button>
                    {mail && (
                      <p className="text-[11px] text-ink-2">
                        {mail.note}{" "}
                        <a className="text-accent underline" href={mail.mailto}>
                          Open in Mail
                        </a>
                      </p>
                    )}
                  </div>
                )}
                {rejected.length > 0 && (
                  <details className="glass-inset">
                    <summary className="cursor-pointer px-4 py-3 text-xs font-medium text-muted">
                      {rejected.length} considered and ruled out
                    </summary>
                    <ul className="space-y-2 px-4 pb-3">
                      {rejected.map((rej, i) => (
                        <li key={`${rej.id}-${i}`} className="flex justify-between text-xs">
                          <span className="font-medium text-ink">{rej.name}</span>
                          <span className="text-muted">{rej.reason}</span>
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
                  <p className="text-xs italic text-muted-2">Agent is starting up…</p>
                ) : (
                  [...session.agent_events].reverse().map((evt) => (
                    <div
                      key={evt.id}
                      className="flex gap-4 border-b border-[var(--hairline)] py-3 last:border-0"
                    >
                      <span className="shrink-0 pt-0.5 font-mono text-[10px] tabular-nums text-muted-2">
                        {new Date(evt.occurred_at).toLocaleTimeString([], {
                          hour12: false,
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </span>
                      <span className="text-xs text-ink-2">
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
        <span className="rounded-full bg-white/60 px-3 py-1 text-[11px] italic text-muted">
          {text}
        </span>
      </div>
    );
  }
  const isAgent = role === "agent";
  return (
    <div className={`flex max-w-[84%] flex-col ${isAgent ? "items-start self-start" : "ml-auto items-end self-end"}`}>
      <span className="mb-1 px-1 text-[10px] font-semibold uppercase tracking-widest text-muted-2">
        {isAgent ? "Agent" : isVenueLeg ? "Venue" : "You"}
      </span>
      <div
        className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
          isAgent
            ? "rounded-tl-sm border border-[var(--hairline-strong)] bg-white/80 text-ink shadow-[0_1px_4px_rgba(21,32,51,0.06)]"
            : isVenueLeg
              ? "rounded-tr-sm bg-[#c47a2c] text-white"
              : "rounded-tr-sm bg-accent text-white"
        }`}
      >
        {text.replace(/\*\*/g, "")}
      </div>
    </div>
  );
}
