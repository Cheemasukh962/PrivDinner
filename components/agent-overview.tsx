import { AgentProcess, activityFromStatus } from "@/components/agent-process";
import { TrustPill } from "@/components/trust-pill";
import type { StoredSession } from "@/lib/store";

export function AgentOverview({ session }: { session: StoredSession | null }) {
  const chosen = session?.last_search?.results.find(
    (r) => r.space.id === session.chosen_space_id,
  );
  const events = [...(session?.agent_events ?? [])].reverse().slice(0, 5);
  const activity = activityFromStatus(session?.status);

  return (
    <div className="space-y-6 p-5" data-testid="agent-overview">
      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-muted-2">
          Now
        </p>
        <p className="text-[15px] font-semibold tracking-tight text-ink">{activity}</p>
      </div>

      <AgentProcess status={session?.status} calls={session?.calls} variant="cards" />

      <div className="glass-inset p-4">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-2">
          Chosen room
        </p>
        {chosen ? (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-ink">{chosen.venue.name}</p>
              <p className="mt-0.5 text-xs text-muted">{chosen.space.name}</p>
            </div>
            <TrustPill
              level={chosen.trust_label}
              selfContradicted={chosen.capacity.self_contradicted}
            />
          </div>
        ) : (
          <p className="text-sm text-muted">No room selected on the call yet.</p>
        )}
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-2">
          Last tool events
        </p>
        {events.length === 0 ? (
          <p className="text-xs italic text-muted-2">Agent is starting up…</p>
        ) : (
          <ul className="space-y-2">
            {events.map((evt) => (
              <li
                key={evt.id}
                className="flex gap-3 rounded-[12px] border border-[var(--hairline)] bg-white/40 px-3 py-2"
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
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
