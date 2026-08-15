"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { ResultCard } from "@/components/result-card";
import { VenueMap } from "@/components/venue-map";
import { toCard, toRejectedRow } from "@/lib/cards";
import { readCompare, toggleCompare } from "@/lib/compare-basket";
import type { SearchResponse } from "@/lib/types";

export default function ResultsPage() {
  const [data, setData] = useState<SearchResponse | null>(null);
  const [basket, setBasket] = useState<string[]>([]);

  useEffect(() => {
    const stored = sessionStorage.getItem("pdf_search_results");
    if (stored) {
      try {
        setData(JSON.parse(stored) as SearchResponse);
      } catch {
        setData(null);
      }
    }
    setBasket(readCompare());
  }, []);

  if (!data) {
    return (
      <AppShell>
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6">
          <p className="text-sm text-muted">No results — go back and search</p>
          <Link href="/" className="btn-secondary h-10 text-sm">
            Back to search
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      end={
        <div className="flex items-center gap-4">
          <Link href="/compare" className="text-xs font-medium text-accent underline">
            Compare{basket.length ? ` (${basket.length})` : ""}
          </Link>
          <span className="hidden text-xs text-muted sm:inline">{data.query.mode_disclosed}</span>
        </div>
      }
    >
      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-24 pt-8">
        <p className="text-sm text-muted">
          {data.query.headcount} {data.query.format} · {data.query.max_commute_minutes} min{" "}
          {data.query.mode} from {data.query.origin_resolved.label}
          {data.coverage.unresolved_address_count > 0
            ? ` · ${data.coverage.unresolved_address_count} GGRA names still unresolved`
            : ""}
        </p>
        <VenueMap
          pins={data.results
            .filter((r) => r.venue.lat != null && r.venue.lng != null)
            .slice(0, 8)
            .map((r) => ({
              id: r.venue.id,
              name: r.venue.name,
              lat: r.venue.lat as number,
              lng: r.venue.lng as number,
            }))}
        />
        <div className="space-y-3">
          {data.results.map((r, i) => {
            const card = toCard(r, i + 1);
            const inBasket = basket.includes(r.space.id);
            return (
              <div key={`${r.venue.id}-${r.space.id}`} className="relative">
                <ResultCard card={card} href={`/venues/${r.venue.id}?space=${r.space.id}`} />
                <button
                  type="button"
                  onClick={() => setBasket(toggleCompare(r.space.id))}
                  className="btn-tiny absolute right-3 top-3"
                >
                  {inBasket ? "In compare" : "+ Compare"}
                </button>
              </div>
            );
          })}
        </div>
        {data.rejected.length > 0 && (
          <details className="glass px-4">
            <summary className="cursor-pointer py-3 text-sm font-medium text-muted">
              {data.rejected.length} considered and ruled out
            </summary>
            <ul className="space-y-2 pb-4">
              {data.rejected.map((rej, i) => {
                const row = toRejectedRow(rej);
                return (
                  <li key={`${row.id}-${i}`} className="flex justify-between gap-4 text-sm">
                    <span className="font-medium text-ink">{row.name}</span>
                    <span className="text-right text-muted">
                      {row.reason}
                      {row.detail ? ` · ${row.detail}` : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          </details>
        )}
      </main>
    </AppShell>
  );
}
