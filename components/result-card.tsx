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
        "group block w-full rounded-xl border bg-white p-4 text-left transition-all",
        "hover:border-zinc-300 hover:shadow-[0_2px_12px_rgba(0,0,0,0.08)]",
        card.selectedOnCall ? "ring-2 ring-zinc-900 border-transparent" : "border-zinc-200/80",
      )}
    >
      <div className="flex items-start gap-4">
        <span className="w-8 shrink-0 pt-0.5 font-mono text-2xl font-light tabular-nums text-zinc-300 group-hover:text-zinc-400">
          {String(card.rank).padStart(2, "0")}
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold leading-tight text-zinc-900">{card.venueName}</p>
              <p className="mt-0.5 text-xs text-zinc-400">{card.place}</p>
            </div>
            {card.selectedOnCall && (
              <span className="shrink-0 rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-white">
                Selected on call
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <span className="inline-flex items-center rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
              {card.commuteChip}
            </span>
            <TrustPill level={card.trustLevel} />
          </div>
          <p className="text-[11px] italic leading-snug text-zinc-400">{card.fitLine}</p>
        </div>
      </div>
    </Link>
  );
}
