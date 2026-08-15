import type {
  CapacityLayout,
  CapacitySignal,
  Claim,
  ClaimKind,
  EventFormat,
  PriceSignal,
  SourceReliability,
  Space,
  TrustLevel,
} from "./types";

export const SOURCE_RELIABILITY: SourceReliability[] = [
  { source_name: "venue_site", capacity_layout: "seated", trusted: true, notes: null },
  { source_name: "venue_site", capacity_layout: "standing", trusted: true, notes: null },
  { source_name: "venue_site", capacity_layout: "reception", trusted: true, notes: null },
  { source_name: "venue_site", capacity_layout: "banquet", trusted: true, notes: null },
  { source_name: "ggra", capacity_layout: "seated", trusted: true, notes: null },
  { source_name: "ggra", capacity_layout: "standing", trusted: true, notes: null },
  { source_name: "opentable", capacity_layout: "seated", trusted: true, notes: null },
  { source_name: "opentable", capacity_layout: "standing", trusted: true, notes: null },
  { source_name: "tagvenue", capacity_layout: "seated", trusted: true, notes: null },
  { source_name: "tagvenue", capacity_layout: "standing", trusted: true, notes: null },
  {
    source_name: "cvent",
    capacity_layout: "standing",
    trusted: false,
    notes: "Cvent max capacity is theater, not reception",
  },
  {
    source_name: "cvent",
    capacity_layout: "reception",
    trusted: false,
    notes: "Cvent max capacity is theater, not reception",
  },
  {
    source_name: "the_vendry",
    capacity_layout: "seated",
    trusted: false,
    notes: "Vendry max seated is often theater relabeled",
  },
  {
    source_name: "the_vendry",
    capacity_layout: "banquet",
    trusted: false,
    notes: null,
  },
  { source_name: "the_vendry", capacity_layout: "standing", trusted: true, notes: null },
  { source_name: "the_vendry", capacity_layout: "reception", trusted: true, notes: null },
  { source_name: "phone_transcript", capacity_layout: "seated", trusted: true, notes: null },
  { source_name: "phone_transcript", capacity_layout: "standing", trusted: true, notes: null },
  { source_name: "wikipedia", capacity_layout: "seated", trusted: false, notes: null },
  { source_name: "wikipedia", capacity_layout: "standing", trusted: false, notes: null },
];

function isTrusted(source: string, layout: string): boolean {
  const row = SOURCE_RELIABILITY.find(
    (r) => r.source_name === source && r.capacity_layout === layout,
  );
  if (row) return row.trusted;
  return source === "venue_site" || source === "phone_transcript" || source === "ggra";
}

export function resolveCapacity(
  space: Space,
  claims: Claim[],
  format: EventFormat,
): CapacitySignal {
  const layout: CapacityLayout = format === "reception" ? "standing" : "seated";
  const kinds: ClaimKind[] =
    layout === "standing"
      ? ["capacity_standing", "capacity_layout"]
      : ["capacity_seated", "capacity_layout"];

  const relevant = claims.filter(
    (c) =>
      c.space_id === space.id &&
      (kinds.includes(c.kind) ||
        (c.kind === "capacity_layout" && c.layout === layout) ||
        (layout === "standing" && c.layout === "reception") ||
        (layout === "seated" && (c.layout === "seated" || c.layout === "banquet"))),
  );

  const selfContradicted = relevant.some((c) => c.self_contradicted);
  const phone = relevant.find((c) => c.source_name === "phone_transcript");
  if (phone?.value_numeric != null) {
    return {
      seated: space.seated_capacity,
      standing: space.standing_capacity,
      layout_used: layout,
      trust: "verified",
      self_contradicted: false,
      source_url: phone.source_url,
      retrieved_at: phone.retrieved_at,
    };
  }

  const trusted = relevant.filter(
    (c) => c.value_numeric != null && isTrusted(c.source_name, c.layout ?? layout),
  );
  const values = [...new Set(trusted.map((c) => Number(c.value_numeric)))];
  const conflicting =
    values.length > 1
      ? trusted.map((c) => ({
          value: Number(c.value_numeric),
          source_name: c.source_name,
          source_url: c.source_url,
        }))
      : undefined;

  let trust: TrustLevel = "unverified";
  if (selfContradicted || (conflicting && conflicting.length > 1)) {
    trust = "unverified";
  } else if (values.length === 1 && trusted.length >= 2) {
    trust = "verified";
  } else if (values.length === 1 && trusted.length === 1) {
    trust = "likely";
  } else if (
    space.seated_capacity != null ||
    space.standing_capacity != null
  ) {
    trust = relevant.length ? "likely" : "unverified";
  }

  return {
    seated: space.seated_capacity,
    standing: space.standing_capacity,
    layout_used: layout,
    trust,
    self_contradicted: selfContradicted,
    conflicting_values: conflicting,
    source_url: trusted[0]?.source_url ?? relevant[0]?.source_url ?? null,
    retrieved_at: trusted[0]?.retrieved_at ?? relevant[0]?.retrieved_at ?? null,
  };
}

export function resolvePrice(claims: Claim[], spaceId: string, venueId: string): PriceSignal {
  const priceClaims = claims.filter(
    (c) =>
      (c.space_id === spaceId || (c.space_id == null && c.venue_id === venueId)) &&
      (c.kind === "min_spend" || c.kind === "per_person" || c.kind === "price_tier"),
  );
  const best =
    priceClaims.find((c) => c.source_name === "phone_transcript") ??
    priceClaims.find((c) => c.source_name === "venue_site") ??
    priceClaims[0];

  if (!best || best.value_numeric == null) {
    return {
      kind: "min_spend",
      amount: null,
      currency: "USD",
      per_person: false,
      trust: "unverified",
      quoted_amount: null,
      loaded_amount: null,
      service_charge_pct: null,
      tax_pct: null,
      retrieved_at: null,
      source_url: null,
      needs_a_call: true,
    };
  }

  const quoted = Number(best.value_numeric);
  const sc = best.service_charge_pct != null ? Number(best.service_charge_pct) : 0;
  const tax = best.tax_pct != null ? Number(best.tax_pct) : 0;
  const loaded = quoted * (1 + sc / 100) * (1 + tax / 100);
  const trust: TrustLevel = best.self_contradicted
    ? "unverified"
    : best.source_name === "venue_site" || best.source_name === "phone_transcript"
      ? "likely"
      : "likely";

  return {
    kind: best.kind === "price_tier" ? "price_tier" : best.kind === "per_person" ? "per_person" : "min_spend",
    amount: quoted,
    currency: best.currency ?? "USD",
    per_person: best.kind === "per_person",
    trust,
    quoted_amount: quoted,
    loaded_amount: Math.round(loaded),
    service_charge_pct: best.service_charge_pct != null ? Number(best.service_charge_pct) : null,
    tax_pct: best.tax_pct != null ? Number(best.tax_pct) : null,
    retrieved_at: best.retrieved_at,
    source_url: best.source_url,
    needs_a_call: false,
  };
}

export function trustScore(trust: TrustLevel, selfContradicted: boolean): number {
  if (selfContradicted) return 0.1;
  if (trust === "verified") return 1;
  if (trust === "likely") return 0.6;
  return 0.25;
}
