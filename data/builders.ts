import type {
  AddressTrust,
  Capacities,
  Claim,
  ClaimKind,
  CapacityLayout,
  ServiceFormatLimits,
  Space,
  SpacePrivacy,
  TrustLevel,
  Venue,
} from "@/lib/types";

export const RETRIEVED = "2026-08-01";

export function venue(
  partial: Partial<Venue> & Pick<Venue, "id" | "name">,
): Venue {
  return {
    address: null,
    city: null,
    region: null,
    postal_code: null,
    country: "US",
    lat: null,
    lng: null,
    address_trust: "likely",
    neighborhood: null,
    events_email: null,
    events_phone: null,
    website_url: null,
    events_url: null,
    menu_url: null,
    dietary_notes: null,
    eligibility_restriction: null,
    requires_permit: false,
    permit_jurisdiction: null,
    is_closed: false,
    closure_verified_at: null,
    reopening_expected: null,
    notes: null,
    ...partial,
  };
}

export function nyc(
  id: string,
  name: string,
  address: string,
  lat: number,
  lng: number,
  extra: Partial<Venue> = {},
): Venue {
  return venue({
    id,
    name,
    address,
    lat,
    lng,
    city: "New York",
    region: "NY",
    country: "US",
    address_trust: "verified",
    neighborhood: extra.neighborhood ?? "Times Square",
    ...extra,
  });
}

export function sf(
  id: string,
  name: string,
  address: string,
  lat: number,
  lng: number,
  extra: Partial<Venue> = {},
): Venue {
  return venue({
    id,
    name,
    address,
    lat,
    lng,
    city: "San Francisco",
    region: "CA",
    country: "US",
    address_trust: (extra.address_trust as AddressTrust) ?? "verified",
    ...extra,
  });
}

export function hi(
  id: string,
  name: string,
  address: string,
  lat: number,
  lng: number,
  extra: Partial<Venue> = {},
): Venue {
  return venue({
    id,
    name,
    address,
    lat,
    lng,
    city: "Honolulu",
    region: "HI",
    country: "US",
    address_trust: "verified",
    neighborhood: extra.neighborhood ?? "Waikiki",
    ...extra,
  });
}

export function space(
  partial: Partial<Space> &
    Pick<Space, "id" | "venue_id" | "name" | "privacy">,
): Space {
  const capacities: Capacities = {
    ...(partial.seated_capacity != null
      ? { seated: partial.seated_capacity, banquet: partial.seated_capacity }
      : {}),
    ...(partial.standing_capacity != null
      ? {
          standing: partial.standing_capacity,
          reception: partial.standing_capacity,
        }
      : {}),
    ...partial.capacities,
  };
  return {
    parent_space_id: null,
    seated_capacity: null,
    standing_capacity: null,
    service_format_limits: {},
    raw_text: null,
    has_av: false,
    has_private_entrance: false,
    has_presentation_screen: false,
    sq_ft: null,
    notes: null,
    ...partial,
    capacities: capacities,
  };
}

export function claim(
  partial: Partial<Claim> &
    Pick<Claim, "id" | "venue_id" | "kind" | "source_name">,
): Claim {
  return {
    space_id: null,
    layout: null,
    value_numeric: null,
    value_text: null,
    currency: null,
    trust: "likely",
    self_contradicted: false,
    source_url: null,
    retrieved_at: RETRIEVED,
    service_charge_pct: null,
    tax_pct: null,
    raw_text: null,
    ...partial,
  };
}

export function capClaim(opts: {
  id: string;
  venue_id: string;
  space_id: string;
  kind: Extract<ClaimKind, "capacity_seated" | "capacity_standing">;
  value: number;
  source_name: string;
  source_url?: string | null;
  trust?: TrustLevel;
  self_contradicted?: boolean;
  raw_text?: string;
  layout?: CapacityLayout;
}): Claim {
  const layout: CapacityLayout =
    opts.layout ?? (opts.kind === "capacity_standing" ? "standing" : "seated");
  return claim({
    id: opts.id,
    venue_id: opts.venue_id,
    space_id: opts.space_id,
    kind: opts.kind,
    layout,
    value_numeric: opts.value,
    value_text: String(opts.value),
    trust: opts.trust ?? "likely",
    self_contradicted: opts.self_contradicted ?? false,
    source_name: opts.source_name,
    source_url: opts.source_url ?? null,
    raw_text: opts.raw_text ?? `${opts.value} ${layout}`,
  });
}

export function room(opts: {
  id: string;
  venue_id: string;
  name: string;
  privacy?: SpacePrivacy;
  seated?: number | null;
  standing?: number | null;
  parent?: string | null;
  av?: boolean;
  screen?: boolean;
  entrance?: boolean;
  sq_ft?: number | null;
  limits?: ServiceFormatLimits;
  raw?: string | null;
  notes?: string | null;
  theater?: number;
}): Space {
  return space({
    id: opts.id,
    venue_id: opts.venue_id,
    parent_space_id: opts.parent ?? null,
    name: opts.name,
    privacy: opts.privacy ?? "private",
    seated_capacity: opts.seated ?? null,
    standing_capacity: opts.standing ?? null,
    capacities: {
      ...(opts.seated != null ? { seated: opts.seated, banquet: opts.seated } : {}),
      ...(opts.standing != null
        ? { standing: opts.standing, reception: opts.standing }
        : {}),
      ...(opts.theater != null ? { theater: opts.theater } : {}),
    },
    service_format_limits: opts.limits ?? {},
    raw_text: opts.raw ?? null,
    has_av: opts.av ?? false,
    has_presentation_screen: opts.screen ?? false,
    has_private_entrance: opts.entrance ?? false,
    sq_ft: opts.sq_ft ?? null,
    notes: opts.notes ?? null,
  });
}
