"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { VenueMap } from "@/components/venue-map";
import { TrustPill } from "@/components/trust-pill";
import { readCompare, writeCompare } from "@/lib/compare-basket";
import { formatMinutes, formatPrice } from "@/lib/format";
import type { CompareResponse, RankedCandidate, SearchResponse } from "@/lib/types";
import type { ReactNode } from "react";

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted-2">Loading…</div>}>
      <CompareInner />
    </Suspense>
  );
}

function CompareInner() {
  const search = useSearchParams();
  const [rows, setRows] = useState<RankedCandidate[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fromQuery = search.get("spaces")?.split(",").filter(Boolean) ?? [];
    const ids = fromQuery.length ? fromQuery : readCompare();
    if (ids.length) writeCompare(ids);
    if (ids.length < 2) return;
    let last: SearchResponse | null = null;
    try {
      const raw = sessionStorage.getItem("pdf_search_results");
      last = raw ? (JSON.parse(raw) as SearchResponse) : null;
    } catch {
      last = null;
    }
    const fromLast = last?.results.filter((r) => ids.includes(r.space.id)) ?? [];
    if (fromLast.length === ids.length) {
      setRows(ids.map((id) => fromLast.find((r) => r.space.id === id)!));
      return;
    }
    fetch("/api/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        space_ids: ids.slice(0, 4),
        origin: last?.query.origin,
        headcount: last?.query.headcount,
        format: last?.query.format,
        mode: last?.query.mode,
        max_commute_minutes: last?.query.max_commute_minutes,
      }),
    })
      .then(async (r) => {
        const json = (await r.json()) as CompareResponse & { error?: string };
        if (!r.ok) throw new Error(json.error ?? "Compare failed");
        setRows(json.candidates);
      })
      .catch((e) => setError(e.message));
  }, [search]);

  const pins = rows
    .filter((r) => r.venue.lat != null && r.venue.lng != null)
    .map((r) => ({
      id: r.space.id,
      name: r.venue.name,
      lat: r.venue.lat as number,
      lng: r.venue.lng as number,
    }));

  return (
    <AppShell
      end={
        <Link href="/results" className="text-xs font-medium text-accent hover:underline">
          Back to results
        </Link>
      }
    >
      <main className="mx-auto max-w-5xl space-y-6 px-4 pb-16 pt-8">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Compare rooms</h1>
        <p className="text-xs text-muted">Inquiry only — not a booking.</p>
        {error && <p className="text-sm text-danger">{error}</p>}
        {rows.length < 2 && !error && (
          <div className="glass p-6">
            <p className="text-sm text-muted">
              Add 2–4 rooms from a venue page, then return here.{" "}
              <Link className="text-accent underline" href="/">
                Search
              </Link>
            </p>
          </div>
        )}
        {pins.length > 0 && <VenueMap pins={pins} height={320} />}
        {rows.length >= 2 && (
          <div className="glass overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-white/40 text-muted-2">
                <tr>
                  <th className="px-4 py-3 font-medium">Field</th>
                  {rows.map((r) => (
                    <th key={r.space.id} className="px-4 py-3 font-medium text-ink">
                      <Link className="text-accent underline" href={`/venues/${r.venue.id}?space=${r.space.id}`}>
                        {r.venue.name}
                      </Link>
                      <div className="mt-1 font-normal text-muted">{r.space.name}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                <Row label="Trust" values={rows.map((r) => <TrustPill key={r.space.id} level={r.trust_label} />)} />
                <Row label="Seated" values={rows.map((r) => String(r.capacity.seated ?? "—"))} />
                <Row label="Standing" values={rows.map((r) => String(r.capacity.standing ?? "—"))} />
                <Row
                  label="Commute"
                  values={rows.map((r) => formatMinutes(r.commute.duration_minutes, r.commute.mode))}
                />
                <Row
                  label="Price"
                  values={rows.map((r) =>
                    r.price.needs_a_call ? "Needs a call" : formatPrice(r.price.amount),
                  )}
                />
                <Row label="Neighborhood" values={rows.map((r) => r.venue.neighborhood ?? "—")} />
                <Row
                  label="Contact"
                  values={rows.map((r) => r.venue.events_email ?? r.venue.events_phone ?? "—")}
                />
              </tbody>
            </table>
          </div>
        )}
      </main>
    </AppShell>
  );
}

function Row({ label, values }: { label: string; values: ReactNode[] }) {
  return (
    <tr>
      <td className="px-4 py-3 font-medium text-muted">{label}</td>
      {values.map((v, i) => (
        <td key={i} className="px-4 py-3 text-ink">
          {v}
        </td>
      ))}
    </tr>
  );
}
