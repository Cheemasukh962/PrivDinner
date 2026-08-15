"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { TrustPill } from "@/components/trust-pill";
import { formatPrice } from "@/lib/format";
import { resolveCapacity, resolvePrice } from "@/lib/trust";
import type { InquiryResponse, VenueDetailResponse } from "@/lib/types";

export default function VenuePage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-zinc-400">Loading…</div>}>
      <VenueInner />
    </Suspense>
  );
}

function VenueInner() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const spaceId = search.get("space");
  const sessionId = search.get("session");
  const [data, setData] = useState<VenueDetailResponse | null>(null);
  const [packet, setPacket] = useState<InquiryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/venues/${params.id}`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error ?? "Not found");
        setData(json);
      })
      .catch((e) => setError(e.message));
  }, [params.id]);

  if (error) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3">
        <p className="text-sm text-zinc-500">{error}</p>
        <Link href="/" className="text-sm underline">
          Back
        </Link>
      </div>
    );
  }
  if (!data) {
    return <div className="p-8 text-sm text-zinc-400">Loading…</div>;
  }

  const { venue, spaces, claims } = data;
  const target = spaces.find((s) => s.id === spaceId) ?? spaces[0];
  const capacity = target ? resolveCapacity(target, claims, "seated") : null;
  const price = target ? resolvePrice(claims, target.id, venue.id) : null;
  const backHref = sessionId ? `/live/${sessionId}` : "/results";

  async function requestHold() {
    if (!target) return;
    const res = await fetch("/api/inquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        space_id: target.id,
        headcount: 30,
        format: "seated",
      }),
    });
    setPacket(await res.json());
  }

  return (
    <div className="min-h-[100dvh] bg-[#F9FAFB] pb-24">
      <header className="sticky top-0 z-20 border-b border-zinc-100 bg-white">
        <div className="mx-auto max-w-3xl space-y-3 px-5 py-4">
          <Link href={backHref} className="text-xs font-medium text-zinc-400 hover:text-zinc-700">
            ← {sessionId ? "Back to live session" : "Back to results"}
          </Link>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold tracking-tight text-zinc-900">{venue.name}</h1>
              <p className="text-xs text-zinc-400">{venue.address}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {target && (
                  <TrustPill
                    level={capacity?.trust}
                    selfContradicted={capacity?.self_contradicted}
                  />
                )}
                {venue.neighborhood && (
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs text-zinc-600">
                    {venue.neighborhood}
                  </span>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              {capacity?.trust !== "verified" && sessionId && (
                <Link
                  href={`/live/${sessionId}`}
                  className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium"
                >
                  Call to verify
                </Link>
              )}
              <button
                type="button"
                onClick={requestHold}
                className="rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white"
              >
                Request a hold
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-4 px-5 pt-6">
        {venue.is_closed && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            Closed{venue.closure_verified_at ? ` as of ${venue.closure_verified_at}` : ""}.
            {venue.reopening_expected ? ` ${venue.reopening_expected}` : ""} Aggregators may still list it.
          </div>
        )}
        {venue.eligibility_restriction && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            Eligibility block: {venue.eligibility_restriction}
          </div>
        )}

        <div className="divide-y divide-zinc-50 overflow-hidden rounded-2xl border border-zinc-100 bg-white shadow-[0_1px_6px_rgba(0,0,0,0.04)]">
          <section className="p-6">
            <h2 className="mb-4 text-sm font-semibold text-zinc-900">Fit</h2>
            {target && (
              <div className="flex flex-wrap gap-5 rounded-xl border border-zinc-100 bg-zinc-50 p-4 text-xs text-zinc-600">
                <span className="font-semibold text-zinc-800">{target.name}</span>
                <span>
                  {target.seated_capacity != null ? `${target.seated_capacity} seated` : "seated unpublished"}
                  {" · "}
                  {target.standing_capacity != null
                    ? `${target.standing_capacity} standing`
                    : "standing unpublished"}
                </span>
                {target.service_format_limits.plated != null && (
                  <span>Plated only to {target.service_format_limits.plated}</span>
                )}
              </div>
            )}
            {venue.notes && <p className="mt-3 text-xs italic text-zinc-500">{venue.notes}</p>}
          </section>

          <section className="p-6">
            <h2 className="mb-4 text-sm font-semibold text-zinc-900">Rooms</h2>
            {spaces.some((s) =>
              claims.some((c) => c.space_id === s.id && c.self_contradicted),
            ) && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">
                This venue disagrees with itself on capacity. Needs a call.
              </div>
            )}
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-100 text-zinc-400">
                  <th className="pb-2 font-medium">Name</th>
                  <th className="pb-2 font-medium">Seated</th>
                  <th className="pb-2 font-medium">Standing</th>
                  <th className="pb-2 font-medium">Privacy</th>
                  <th className="pb-2 text-right font-medium">Trust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {spaces.map((s) => {
                  const cap = resolveCapacity(s, claims, "seated");
                  const seatedConflict = claims
                    .filter(
                      (c) =>
                        c.space_id === s.id &&
                        c.kind === "capacity_seated" &&
                        c.value_numeric != null,
                    )
                    .map((c) => Number(c.value_numeric));
                  const unique = [...new Set(seatedConflict)];
                  return (
                    <tr key={s.id} className={s.id === target?.id ? "bg-zinc-50/50" : ""}>
                      <td className="py-3 font-medium text-zinc-800">{s.name}</td>
                      <td className="py-3 text-zinc-500">
                        {unique.length > 1 ? (
                          <span>
                            {unique.join(" / ")}{" "}
                            <span className="rounded bg-amber-100 px-1 text-[9px] text-amber-700">
                              varies
                            </span>
                          </span>
                        ) : (
                          (s.seated_capacity ?? "—")
                        )}
                      </td>
                      <td className="py-3 text-zinc-500">{s.standing_capacity ?? "—"}</td>
                      <td className="py-3 capitalize text-zinc-500">{s.privacy.replace("_", " ")}</td>
                      <td className="py-3 text-right">
                        <TrustPill level={cap.trust} selfContradicted={cap.self_contradicted} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          <section className="p-6">
            <h2 className="mb-4 text-sm font-semibold text-zinc-900">Price</h2>
            {price?.needs_a_call || price?.amount == null ? (
              <TrustPill level="unverified" prefix="Price" />
            ) : (
              <div className="space-y-2">
                <p className="text-xl font-semibold text-zinc-900">
                  {price.per_person
                    ? `${formatPrice(price.amount)} / person`
                    : `${formatPrice(price.amount)} min spend`}
                </p>
                <TrustPill level={price.trust} prefix="Price" />
                {(price.service_charge_pct != null || price.tax_pct != null) && (
                  <p className="text-xs text-zinc-500">
                    Quoted {formatPrice(price.quoted_amount)} · loaded{" "}
                    {formatPrice(price.loaded_amount)}
                    {price.service_charge_pct != null ? ` · ${price.service_charge_pct}% service` : ""}
                    {price.tax_pct != null ? ` · ${price.tax_pct}% tax` : ""}
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="p-6">
            <h2 className="mb-4 text-sm font-semibold text-zinc-900">Logistics</h2>
            <div className="grid grid-cols-1 gap-5 text-xs sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                  Contact
                </p>
                {venue.events_email && (
                  <a className="block underline" href={`mailto:${venue.events_email}`}>
                    {venue.events_email}
                  </a>
                )}
                {venue.events_phone && (
                  <a className="block underline" href={`tel:${venue.events_phone}`}>
                    {venue.events_phone}
                  </a>
                )}
                {!venue.events_email && !venue.events_phone && (
                  <span className="text-zinc-400">Not published</span>
                )}
              </div>
              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                  Dietary
                </p>
                <p className="text-zinc-600">{venue.dietary_notes ?? "Not published"}</p>
              </div>
              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                  Menu
                </p>
                {venue.menu_url ? (
                  <a className="underline" href={venue.menu_url} target="_blank" rel="noreferrer">
                    View menu
                  </a>
                ) : (
                  <span className="text-zinc-400">Not available online</span>
                )}
              </div>
            </div>
          </section>

          <section className="px-6">
            <details>
              <summary className="cursor-pointer py-5 text-xs font-medium text-zinc-400">
                Sources ({claims.length})
              </summary>
              <ul className="space-y-2 pb-6">
                {claims.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between rounded-lg border border-zinc-100 bg-zinc-50 px-3 py-2.5 text-xs"
                  >
                    <span className="font-medium text-zinc-700">
                      {c.source_name} · {c.kind}
                      {c.value_numeric != null ? ` · ${c.value_numeric}` : ""}
                    </span>
                    <span className="text-zinc-400">{c.retrieved_at}</span>
                  </li>
                ))}
              </ul>
            </details>
          </section>
        </div>

        {packet && (
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 text-sm">
            <p className="mb-2 font-semibold text-emerald-700">Inquiry prepared — not a reservation</p>
            <p className="mb-2 text-xs font-medium text-zinc-500">{packet.subject}</p>
            <pre className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-700">{packet.body}</pre>
            {packet.to_email && <p className="mt-3 text-xs text-zinc-400">To {packet.to_email}</p>}
          </div>
        )}
      </main>
    </div>
  );
}
