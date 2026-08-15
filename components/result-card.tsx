import Link from "next/link";
import { TrustPill } from "@/components/trust-pill";
import type { ResultCardModel } from "@/lib/cards";
import { cn } from "@/lib/cn";

export function ResultCard({
  card,
  href,
}: {
  card: ResultCardModel;
  href: string;
}) {
  return (
    <Link
      href={href}
      data-testid={`result-card-${card.venueId}`}
      className={cn(
        "group block w-full rounded-[16px] border p-4 text-left transition-all",
        "bg-white/70 hover:bg-white/90",
        "hover:shadow-[0_8px_24px_rgba(21,40,80,0.08)]",
        card.selectedOnCall
          ? "border-transparent ring-2 ring-accent"
          : "border-[var(--hairline-strong)] hover:border-accent/30",
      )}
    >
      <div className="flex items-start gap-4">
        <span className="w-8 shrink-0 pt-0.5 font-mono text-2xl font-light tabular-nums text-muted-2 group-hover:text-accent">
          {String(card.rank).padStart(2, "0")}
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold leading-tight text-ink">{card.venueName}</p>
              <p className="mt-0.5 text-xs text-muted">{card.address ?? card.place}</p>
            </div>
            {card.selectedOnCall && (
              <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium text-white">
                Selected on call
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-accent">
              {card.commuteChip}
            </span>
            <span className="inline-flex items-center rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-medium text-ink-2">
              {card.priceChip}
            </span>
            <TrustPill level={card.trustLevel} />
          </div>
          <p className="text-[11px] italic leading-snug text-muted">{card.fitLine}</p>
          {card.contact && <p className="text-[10px] text-muted-2">{card.contact}</p>}
        </div>
      </div>
    </Link>
  );
}
