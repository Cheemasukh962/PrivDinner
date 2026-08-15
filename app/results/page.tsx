"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ResultCard } from "@/components/result-card";
import { toCard, toRejectedRow } from "@/lib/cards";
import type { SearchResponse } from "@/lib/types";

export default function ResultsPage() {
  const [data, setData] = useState<SearchResponse | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem("pdf_search_results");
    if (stored) {
      try {
        setData(JSON.parse(stored) as SearchResponse);
      } catch {
        setData(null);
      }
    }
  }, []);

  if (!data) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 p-6">
        <p className="text-sm text-zinc-500">No results — go back and search</p>
        <Link href="/" className="rounded-lg border border-zinc-200 px-4 py-2 text-sm">
          Back to search
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] pb-24">
      <header className="sticky top-0 z-10 border-b border-zinc-100 bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link href="/" className="text-sm font-medium text-zinc-500 hover:text-zinc-900">
            ← Back
          </Link>
          <div className="text-xs text-zinc-400">{data.query.mode_disclosed}</div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 pt-8">
        <p className="text-sm text-zinc-500">
          {data.query.headcount} {data.query.format} · {data.query.max_commute_minutes} min{" "}
          {data.query.mode} from {data.query.origin_resolved.label}
        </p>
        <div className="space-y-3">
          {data.results.map((r, i) => {
            const card = toCard(r, i + 1);
            return (
              <ResultCard
                key={`${r.venue.id}-${r.space.id}`}
                card={card}
                href={`/venues/${r.venue.id}?space=${r.space.id}`}
              />
            );
          })}
        </div>
        {data.rejected.length > 0 && (
          <details className="rounded-xl border border-zinc-200 bg-white px-4">
            <summary className="cursor-pointer py-3 text-sm font-medium text-zinc-500">
              {data.rejected.length} considered and ruled out
            </summary>
            <ul className="space-y-2 pb-4">
              {data.rejected.map((rej, i) => {
                const row = toRejectedRow(rej);
                return (
                  <li key={`${row.id}-${i}`} className="flex justify-between gap-4 text-sm">
                    <span className="font-medium text-zinc-800">{row.name}</span>
                    <span className="text-right text-zinc-400">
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
    </div>
  );
}
