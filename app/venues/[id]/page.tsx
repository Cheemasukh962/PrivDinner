"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { TrustPill } from "@/components/trust-pill";
import { VenueMap } from "@/components/venue-map";
import { formatPrice } from "@/lib/format";
import { toggleCompare, readCompare } from "@/lib/compare-basket";
import { resolveCapacity, resolvePrice } from "@/lib/trust";
import type { InquiryResponse, VenueDetailResponse } from "@/lib/types";
import type { MailResult } from "@/lib/email";

export default function VenuePage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted-2">Loading…</div>}>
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
  const [packet, setPacket] = useState<(InquiryResponse & { mail?: MailResult }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [compared, setCompared] = useState(false);
  const [plannerEmail, setPlannerEmail] = useState("");

  useEffect(() => {
    fetch(`/api/venues/${params.id}`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error ?? "Not found");
        setData(json);
        const space = search.get("space") ?? json.spaces[0]?.id;
        if (space) setCompared(readCompare().includes(space));
      })
      .catch((e) => setError(e.message));
  }, [params.id, search]);

  if (error) {
    return (
      <AppShell>
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
          <p className="text-sm text-muted">{error}</p>
          <Link href="/" className="text-sm text-accent underline">
            Back
          </Link>
        </div>
      </AppShell>
    );
  }
  if (!data) {
    return (
      <AppShell>
        <div className="p-8 text-sm text-muted-2">Loading…</div>
      </AppShell>
    );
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
        planner_email: plannerEmail || undefined,
      }),
    });
    setPacket(await res.json());
  }

  return (
    <AppShell
      end={
        <Link href={backHref} className="text-xs font-medium text-accent hover:underline">
          {sessionId ? "Back to live session" : "Back to results"}
        </Link>
      }
    >
      <div className="mx-auto max-w-3xl px-5 pb-24 pt-6">
        <header className="glass mb-4 p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold tracking-tight text-ink">{venue.name}</h1>
              <p className="text-xs text-muted">{venue.address}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {target && (
                  <TrustPill
                    level={capacity?.trust}
                    selfContradicted={capacity?.self_contradicted}
                  />
                )}
                {venue.neighborhood && (
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs text-accent">
                    {venue.neighborhood}
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {capacity?.trust !== "verified" && sessionId && (
                <Link href={`/live/${sessionId}`} className="btn-secondary h-9 px-3 text-xs">
                  Call to verify
                </Link>
              )}
              {target && (
                <button
                  type="button"
                  onClick={() => setCompared(toggleCompare(target.id).includes(target.id))}
                  className="btn-secondary h-9 px-3 text-xs"
                >
                  {compared ? "In compare" : "Add to compare"}
                </button>
              )}
              <Link href="/compare" className="btn-secondary h-9 px-3 text-xs">
                Compare
              </Link>
              <button type="button" onClick={requestHold} className="btn-primary h-9 px-3 text-xs">
                Request a hold
              </button>
            </div>
          </div>
        </header>

        <main className="space-y-4">
          {venue.lat != null && venue.lng != null && (
            <VenueMap pins={[{ id: venue.id, name: venue.name, lat: venue.lat, lng: venue.lng }]} />
          )}
          {venue.is_closed && (
            <div className="rounded-[16px] border border-[var(--trust-call-border)] bg-[var(--trust-call-bg)] px-4 py-3 text-xs font-medium text-trust-call">
              Closed{venue.closure_verified_at ? ` as of ${venue.closure_verified_at}` : ""}.
              {venue.reopening_expected ? ` ${venue.reopening_expected}` : ""} Aggregators may still
              list it.
            </div>
          )}
          {venue.eligibility_restriction && (
            <div className="rounded-[16px] border border-[var(--trust-call-border)] bg-[var(--trust-call-bg)] px-4 py-3 text-xs font-medium text-trust-call">
              Eligibility block: {venue.eligibility_restriction}
            </div>
          )}

          <div className="glass divide-y divide-[var(--hairline)] overflow-hidden">
            <section className="p-6">
              <h2 className="mb-4 text-sm font-semibold text-ink">Fit</h2>
              {target && (
                <div className="glass-inset flex flex-wrap gap-5 p-4 text-xs text-ink-2">
                  <span className="font-semibold text-ink">{target.name}</span>
                  <span>
                    {target.seated_capacity != null
                      ? `${target.seated_capacity} seated`
                      : "seated unpublished"}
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
              {venue.notes && <p className="mt-3 text-xs italic text-muted">{venue.notes}</p>}
            </section>

            <section className="p-6">
              <h2 className="mb-4 text-sm font-semibold text-ink">Rooms</h2>
              {spaces.some((s) => claims.some((c) => c.space_id === s.id && c.self_contradicted)) && (
                <div className="mb-4 rounded-[12px] border border-[var(--trust-call-border)] bg-[var(--trust-call-bg)] px-3 py-2.5 text-xs font-medium text-trust-call">
                  This venue disagrees with itself on capacity. Needs a call.
                </div>
              )}
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--hairline)] text-muted-2">
                    <th className="pb-2 font-medium">Name</th>
                    <th className="pb-2 font-medium">Seated</th>
                    <th className="pb-2 font-medium">Standing</th>
                    <th className="pb-2 font-medium">Privacy</th>
                    <th className="pb-2 text-right font-medium">Trust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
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
                      <tr key={s.id} className={s.id === target?.id ? "bg-accent-soft/50" : ""}>
                        <td className="py-3 font-medium text-ink">{s.name}</td>
                        <td className="py-3 text-muted">
                          {unique.length > 1 ? (
                            <span>
                              {unique.join(" / ")}{" "}
                              <span className="rounded bg-[var(--trust-likely-bg)] px-1 text-[9px] text-trust-likely">
                                varies
                              </span>
                            </span>
                          ) : (
                            (s.seated_capacity ?? "—")
                          )}
                        </td>
                        <td className="py-3 text-muted">{s.standing_capacity ?? "—"}</td>
                        <td className="py-3 capitalize text-muted">{s.privacy.replace("_", " ")}</td>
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
              <h2 className="mb-4 text-sm font-semibold text-ink">Price</h2>
              {price?.needs_a_call || price?.amount == null ? (
                <TrustPill level="unverified" prefix="Price" />
              ) : (
                <div className="space-y-2">
                  <p className="text-xl font-semibold text-ink">
                    {price.per_person
                      ? `${formatPrice(price.amount)} / person`
                      : `${formatPrice(price.amount)} min spend`}
                  </p>
                  <TrustPill level={price.trust} prefix="Price" />
                  {(price.service_charge_pct != null || price.tax_pct != null) && (
                    <p className="text-xs text-muted">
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
              <h2 className="mb-4 text-sm font-semibold text-ink">Logistics</h2>
              <div className="grid grid-cols-1 gap-5 text-xs sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-2">
                    Contact
                  </p>
                  {venue.events_email && (
                    <a className="block text-accent underline" href={`mailto:${venue.events_email}`}>
                      {venue.events_email}
                    </a>
                  )}
                  {venue.events_phone && (
                    <a className="block text-accent underline" href={`tel:${venue.events_phone}`}>
                      {venue.events_phone}
                    </a>
                  )}
                  {!venue.events_email && !venue.events_phone && (
                    <span className="text-muted-2">Not published</span>
                  )}
                </div>
                <div>
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-2">
                    Dietary
                  </p>
                  <p className="text-ink-2">{venue.dietary_notes ?? "Not published"}</p>
                </div>
                <div>
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-2">
                    Menu
                  </p>
                  {venue.menu_url ? (
                    <a className="text-accent underline" href={venue.menu_url} target="_blank" rel="noreferrer">
                      View menu
                    </a>
                  ) : (
                    <span className="text-muted-2">Not available online</span>
                  )}
                </div>
              </div>
            </section>

            <section className="px-6">
              <details>
                <summary className="cursor-pointer py-5 text-xs font-medium text-muted">
                  Sources ({claims.length})
                </summary>
                <ul className="space-y-2 pb-6">
                  {claims.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center justify-between rounded-[12px] border border-[var(--hairline)] bg-white/40 px-3 py-2.5 text-xs"
                    >
                      <span className="font-medium text-ink">
                        {c.source_name} · {c.kind}
                        {c.value_numeric != null ? ` · ${c.value_numeric}` : ""}
                      </span>
                      <span className="text-muted-2">{c.retrieved_at}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </section>
          </div>

          <div className="glass space-y-3 p-5 text-sm">
            <p className="font-semibold text-ink">Email me this inquiry</p>
            <p className="text-xs text-muted">
              Hold request + written quote draft only. Never a booking. Free — opens your mail app, or
              Resend if a key is set.
            </p>
            <input
              type="email"
              className="field-input"
              placeholder="you@email.com"
              value={plannerEmail}
              onChange={(e) => setPlannerEmail(e.target.value)}
            />
            <button type="button" onClick={requestHold} className="btn-primary w-full text-sm">
              Email me the hold request
            </button>
            {packet && (
              <div className="space-y-2 border-t border-[var(--hairline)] pt-3">
                <p className="font-semibold text-trust-verified">Inquiry prepared — not a reservation</p>
                {packet.mail && (
                  <p className="text-xs text-ink-2">
                    {packet.mail.note}{" "}
                    <a className="text-accent underline" href={packet.mail.mailto}>
                      Open in Mail
                    </a>
                  </p>
                )}
                <p className="text-xs font-medium text-muted">{packet.subject}</p>
                <pre className="whitespace-pre-wrap text-xs leading-relaxed text-ink-2">{packet.body}</pre>
                {packet.to_email && <p className="text-xs text-muted-2">Venue copy to {packet.to_email}</p>}
              </div>
            )}
          </div>
        </main>
      </div>
    </AppShell>
  );
}
