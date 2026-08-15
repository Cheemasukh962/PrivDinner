/** Frozen in Phase 0. Do not add fields without updating CONTRACT.md and the migration. */

export type TrustLevel = "verified" | "likely" | "unverified";
export type AddressTrust = "verified" | "likely" | "unresolved";
export type CommuteMode = "walk" | "drive";
export type EventFormat = "seated" | "reception";
export type SpacePrivacy =
  | "private"
  | "semi_private"
  | "buyout"
  | "outdoor"
  | "permit";

export type ClaimKind =
  | "capacity_seated"
  | "capacity_standing"
  | "capacity_layout"
  | "min_spend"
  | "price_tier"
  | "per_person"
  | "service_charge"
  | "dietary"
  | "eligibility"
  | "closed"
  | "hours"
  | "constraint";

export type CapacityLayout =
  | "seated"
  | "standing"
  | "banquet"
  | "theater"
  | "classroom"
  | "reception";

export type SessionStatus =
  | "created"
  | "intake"
  | "searching"
  | "awaiting_pick"
  | "verify"
  | "relay"
  | "complete"
  | "failed";

export type CallLeg = "intake" | "verify" | "relay";
export type CallStatus =
  | "queued"
  | "ringing"
  | "in_progress"
  | "completed"
  | "failed"
  | "no_answer";

export type Capacities = Partial<Record<CapacityLayout, number>>;

export type ServiceFormatLimits = Partial<{
  plated: number;
  family_style: number;
  buffet: number;
  cocktail: number;
}>;

export type Venue = {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  region: string | null;
  postal_code: string | null;
  country: string;
  lat: number | null;
  lng: number | null;
  address_trust: AddressTrust;
  neighborhood: string | null;
  events_email: string | null;
  events_phone: string | null;
  website_url: string | null;
  events_url: string | null;
  menu_url: string | null;
  dietary_notes: string | null;
  eligibility_restriction: string | null;
  requires_permit: boolean;
  permit_jurisdiction: string | null;
  is_closed: boolean;
  closure_verified_at: string | null;
  reopening_expected: string | null;
  notes: string | null;
};

export type Space = {
  id: string;
  venue_id: string;
  parent_space_id: string | null;
  name: string;
  privacy: SpacePrivacy;
  seated_capacity: number | null;
  standing_capacity: number | null;
  capacities: Capacities;
  service_format_limits: ServiceFormatLimits;
  raw_text: string | null;
  has_av: boolean;
  has_private_entrance: boolean;
  has_presentation_screen: boolean;
  sq_ft: number | null;
  notes: string | null;
};

export type Claim = {
  id: string;
  venue_id: string;
  space_id: string | null;
  kind: ClaimKind;
  layout: CapacityLayout | string | null;
  value_numeric: number | null;
  value_text: string | null;
  currency: string | null;
  trust: TrustLevel;
  self_contradicted: boolean;
  source_name: string;
  source_url: string | null;
  retrieved_at: string;
  service_charge_pct: number | null;
  tax_pct: number | null;
  raw_text: string | null;
};

export type SourceReliability = {
  source_name: string;
  capacity_layout: string;
  trusted: boolean;
  notes: string | null;
};

export type Origin = {
  address?: string;
  lat?: number;
  lng?: number;
};

export type SearchRequest = {
  origin: Origin;
  headcount: number;
  format: EventFormat;
  max_commute_minutes: number;
  mode: CommuteMode;
  date?: string;
  dietary?: string[];
  q?: string;
  scenario_id?: ScenarioId;
};

export type ScenarioId =
  | "times-square-50"
  | "salesforce-30"
  | "waikiki-200"
  | "expo-30"
  | "expo-200";

export type CommuteResult = {
  mode: CommuteMode;
  duration_minutes: number;
  distance_meters: number;
  source: "ors" | "cache" | "haversine";
};

export type PriceSignal = {
  kind: "min_spend" | "price_tier" | "per_person";
  amount: number | null;
  currency: string;
  per_person: boolean;
  trust: TrustLevel;
  quoted_amount: number | null;
  loaded_amount: number | null;
  service_charge_pct: number | null;
  tax_pct: number | null;
  retrieved_at: string | null;
  source_url: string | null;
  needs_a_call: boolean;
};

export type CapacitySignal = {
  seated: number | null;
  standing: number | null;
  layout_used: CapacityLayout;
  trust: TrustLevel;
  self_contradicted: boolean;
  conflicting_values?: { value: number; source_name: string; source_url: string | null }[];
  source_url: string | null;
  retrieved_at: string | null;
};

export type RankedCandidate = {
  venue: Venue;
  space: Space;
  rooms: Space[];
  commute: CommuteResult;
  score: number;
  score_reasons: string[];
  capacity: CapacitySignal;
  price: PriceSignal;
  trust_label: TrustLevel;
};

export type RejectReason =
  | "too_small"
  | "outside_commute"
  | "wrong_format"
  | "closed"
  | "eligibility"
  | "requires_permit"
  | "service_format"
  | "address_unresolved"
  | "buyout_only_too_large";

export type RejectedCandidate = {
  venue: Pick<Venue, "id" | "name" | "address" | "is_closed">;
  space: Pick<Space, "id" | "name" | "seated_capacity" | "standing_capacity"> | null;
  reason: RejectReason;
  detail: string;
};

export type SearchResponse = {
  query: SearchRequest & {
    origin_resolved: { lat: number; lng: number; label: string };
    mode_disclosed: string;
  };
  results: RankedCandidate[];
  rejected: RejectedCandidate[];
  coverage: {
    unresolved_address_count: number;
    flagged_claim_count: number;
    closed_shown_as_warning: number;
  };
};

export type VenueDetailResponse = {
  venue: Venue;
  spaces: Space[];
  claims: Claim[];
};

export type CompareRequest = { space_ids: string[] };
export type CompareResponse = { candidates: RankedCandidate[] };

export type InquiryRequest = {
  space_id: string;
  headcount: number;
  format: EventFormat;
  date?: string;
  dietary?: string[];
  planner_name?: string;
  planner_email?: string;
};

export type InquiryResponse = {
  subject: string;
  body: string;
  to_email: string | null;
  to_phone: string | null;
};

export type GeocodeRequest = { query: string; focus?: Origin };
export type GeocodeResponse = {
  lat: number;
  lng: number;
  label: string;
  confidence: number;
};

export type Session = {
  id: string;
  status: SessionStatus;
  planner_phone: string | null;
  venue_phone: string | null;
  brief: Partial<SearchRequest> & {
    chosen_space_id?: string;
    planner_email?: string;
    planner_name?: string;
  };
  chosen_space_id: string | null;
  created_at: string;
  updated_at: string;
};

export type Call = {
  id: string;
  session_id: string;
  leg: CallLeg;
  provider: string;
  provider_call_id: string | null;
  status: CallStatus;
  recording_url: string | null;
  transcript_text: string | null;
};

export type CallEvent = {
  id: string;
  call_id: string;
  role: "agent" | "human" | "system";
  text: string;
  occurred_at: string;
};

export type AgentEvent = {
  id: string;
  session_id: string;
  kind: string;
  payload: Record<string, unknown>;
  occurred_at: string;
};

export type StartCallRequest = {
  session_id?: string;
  to_phone?: string;
  planner_phone?: string;
  live_voice?: boolean;
  replay?: boolean;
  brief?: Partial<SearchRequest> & { chosen_space_id?: string };
};

export type StartCallResponse = {
  session_id: string;
  call_id: string;
  status: CallStatus;
};
