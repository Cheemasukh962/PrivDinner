import type { Call, CallLeg, SessionStatus } from "@/lib/types";
import { cn } from "@/lib/cn";

export type ProcessSnapshot = {
  current: CallLeg;
  done: CallLeg[];
  complete: boolean;
  failed: boolean;
};

const LEGS: {
  id: CallLeg;
  n: string;
  title: string;
  blurb: string;
}[] = [
  {
    id: "intake",
    n: "01",
    title: "Intake",
    blurb: "Talks to the planner, fills the brief, ranks rooms",
  },
  {
    id: "verify",
    n: "02",
    title: "Verify",
    blurb: "Calls the venue, confirms capacity and min-spend, requests a hold + written quote",
  },
  {
    id: "relay",
    n: "03",
    title: "Relay",
    blurb: "Calls the planner back with what was confirmed",
  },
];

export function processFromStatus(status: SessionStatus | null | undefined): ProcessSnapshot {
  const complete = status === "complete";
  const failed = status === "failed";
  let current: CallLeg = "intake";
  if (status === "verify") current = "verify";
  else if (status === "relay" || complete) current = "relay";

  const done: CallLeg[] = [];
  if (status === "verify" || status === "relay" || complete) done.push("intake");
  if (status === "relay" || complete) done.push("verify");
  if (complete) done.push("relay");

  return { current, done, complete, failed };
}

export function activityFromStatus(status: SessionStatus | null | undefined): string {
  switch (status) {
    case "created":
      return "Waiting to connect with the planner";
    case "intake":
      return "Talking with the planner and filling the brief";
    case "searching":
      return "Ranking rooms against the brief";
    case "awaiting_pick":
      return "Rooms ranked — waiting for a pick on the call";
    case "verify":
      return "Calling the venue to confirm capacity, min-spend, and a hold";
    case "relay":
      return "Calling the planner back with what was confirmed";
    case "complete":
      return "All three legs finished";
    case "failed":
      return "This session stopped — review the log";
    default:
      return "Three sequential legs. Intake starts the session.";
  }
}

function legDetail(
  id: CallLeg,
  status: SessionStatus | null | undefined,
  snap: ProcessSnapshot,
  preview: boolean,
): string {
  if (preview) {
    if (id === "intake") return "Starts here";
    if (id === "verify") return "Then the venue";
    return "Then you";
  }
  const done = snap.done.includes(id) || snap.complete;
  if (id === "intake") {
    if (done) return "Brief filled · rooms ranked";
    if (status === "searching") return "Ranking rooms now";
    if (status === "awaiting_pick") return "Rooms ranked · waiting for a pick";
    if (status === "intake" || status === "created") return "Talking with the planner";
    return LEGS[0].blurb;
  }
  if (id === "verify") {
    if (done) return "Hold requested · quote in writing";
    if (snap.current === "verify") return "On the venue call";
    return "After a room is picked";
  }
  if (done) return "Planner briefed on what was confirmed";
  if (snap.current === "relay") return "On the planner callback";
  return "After the venue confirms";
}

function callFor(calls: Call[] | undefined, leg: CallLeg) {
  return calls?.filter((c) => c.leg === leg).at(-1);
}

export function AgentProcess({
  status,
  calls,
  variant = "cards",
}: {
  status?: SessionStatus | null;
  calls?: Call[];
  variant?: "cards" | "strip" | "rail";
}) {
  const preview = status == null && variant !== "rail";
  const snap = processFromStatus(preview ? undefined : status);

  if (variant === "rail") {
    return (
      <ol className="flex items-center gap-1" data-testid="agent-process" aria-label="Agent process">
        {LEGS.map((leg, i) => {
          const current = !preview && snap.current === leg.id && !snap.complete;
          const done = snap.done.includes(leg.id);
          return (
            <li key={leg.id} className="flex items-center gap-1">
              {i > 0 && (
                <span
                  className={cn(
                    "h-px w-3 sm:w-5",
                    done || snap.complete ? "bg-accent/50" : "bg-[var(--hairline-strong)]",
                  )}
                />
              )}
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide",
                  current && "bg-accent text-white",
                  done && !current && "bg-[var(--trust-verified-bg)] text-trust-verified",
                  !current && !done && "bg-white/50 text-muted",
                  snap.failed && current && "bg-trust-call text-white",
                )}
              >
                {leg.title}
              </span>
            </li>
          );
        })}
      </ol>
    );
  }

  if (variant === "strip") {
    return (
      <div
        className="glass grid grid-cols-1 gap-0 overflow-hidden sm:grid-cols-3"
        data-testid="agent-process"
      >
        {LEGS.map((leg, i) => {
          const current = !preview && snap.current === leg.id && !snap.complete;
          const done = snap.done.includes(leg.id);
          return (
            <div
              key={leg.id}
              className={cn(
                "relative px-5 py-4",
                i > 0 && "border-t border-[var(--hairline)] sm:border-l sm:border-t-0",
                current && "leg-live bg-accent-soft",
              )}
            >
              <p className="mb-1 flex items-center gap-2 font-mono text-[10px] tabular-nums text-muted-2">
                {leg.n}
                {current && <span className="pulse-dot" aria-hidden><i /></span>}
                {done && !current && (
                  <span className="text-[10px] font-semibold text-trust-verified">Done</span>
                )}
              </p>
              <p className="text-[13px] font-semibold tracking-tight text-ink">{leg.title}</p>
              <p className="mt-1 text-[11px] leading-snug text-muted">
                {legDetail(leg.id, status, snap, preview)}
              </p>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3" data-testid="agent-process">
      {LEGS.map((leg, i) => {
        const current = !preview && snap.current === leg.id && !snap.complete;
        const done = snap.done.includes(leg.id);
        const call = callFor(calls, leg.id);
        return (
          <div
            key={leg.id}
            className={cn(
              "glass-inset relative p-4",
              current && "leg-live bg-accent-soft",
              snap.failed && current && "ring-1 ring-trust-call/40",
            )}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-[11px] tabular-nums text-muted-2">{leg.n}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                  current && "bg-accent text-white",
                  done && !current && "bg-[var(--trust-verified-bg)] text-trust-verified",
                  !current && !done && "bg-white/60 text-muted",
                )}
              >
                {snap.complete || done ? "Done" : current ? (snap.failed ? "Stopped" : "Now") : "Next"}
              </span>
            </div>
            <h3 className="text-[15px] font-semibold tracking-tight text-ink">{leg.title}</h3>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-2">{leg.blurb}</p>
            <p className="mt-3 text-[11px] font-medium text-muted">
              {legDetail(leg.id, status, snap, false)}
            </p>
            {call && (
              <p className="mt-2 text-[10px] uppercase tracking-wider text-muted-2">
                Call {call.status.replace("_", " ")}
              </p>
            )}
            {i < 2 && (
              <span className="pointer-events-none absolute -right-2 top-1/2 hidden h-px w-3 bg-[var(--hairline-strong)] md:block" />
            )}
          </div>
        );
      })}
    </div>
  );
}
