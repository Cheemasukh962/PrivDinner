-- Private Dining Finder — Phase 0 schema.
-- Freeze this file. Seed and API agents must not add columns without updating
-- CONTRACT.md and lib/types.ts first.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type trust_level as enum ('verified', 'likely', 'unverified');
create type address_trust_level as enum ('verified', 'likely', 'unresolved');
create type commute_mode as enum ('walk', 'drive');
create type event_format as enum ('seated', 'reception');
create type space_privacy as enum ('private', 'semi_private', 'buyout', 'outdoor', 'permit');
create type claim_kind as enum (
  'capacity_seated',
  'capacity_standing',
  'capacity_layout',
  'min_spend',
  'price_tier',
  'per_person',
  'service_charge',
  'dietary',
  'eligibility',
  'closed',
  'hours',
  'constraint'
);
create type session_status as enum (
  'created',
  'intake',
  'searching',
  'awaiting_pick',
  'verify',
  'relay',
  'complete',
  'failed'
);
create type call_leg as enum ('intake', 'verify', 'relay');
create type call_status as enum (
  'queued',
  'ringing',
  'in_progress',
  'completed',
  'failed',
  'no_answer'
);

-- ---------------------------------------------------------------------------
-- Venues
-- ---------------------------------------------------------------------------

create table venues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  city text,
  region text,
  postal_code text,
  country text not null default 'US',
  lat double precision,
  lng double precision,
  address_trust address_trust_level not null default 'unresolved',
  neighborhood text,
  events_email text,
  events_phone text,
  website_url text,
  events_url text,
  menu_url text,
  dietary_notes text,
  eligibility_restriction text,
  requires_permit boolean not null default false,
  permit_jurisdiction text,
  is_closed boolean not null default false,
  closure_verified_at date,
  reopening_expected text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index venues_geo_idx on venues (lat, lng) where lat is not null and lng is not null;
create index venues_city_idx on venues (city);
create index venues_closed_idx on venues (is_closed);

-- ---------------------------------------------------------------------------
-- Spaces (one named room / layout per row)
-- ---------------------------------------------------------------------------

create table spaces (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references venues (id) on delete cascade,
  parent_space_id uuid references spaces (id) on delete set null,
  name text not null,
  privacy space_privacy not null default 'private',
  seated_capacity integer,
  standing_capacity integer,
  capacities jsonb not null default '{}'::jsonb,
  service_format_limits jsonb not null default '{}'::jsonb,
  raw_text text,
  has_av boolean not null default false,
  has_private_entrance boolean not null default false,
  has_presentation_screen boolean not null default false,
  sq_ft integer,
  notes text,
  created_at timestamptz not null default now()
);

create index spaces_venue_idx on spaces (venue_id);
create index spaces_seated_idx on spaces (seated_capacity);
create index spaces_standing_idx on spaces (standing_capacity);

comment on column spaces.capacities is
  'Layout map: seated, standing, banquet, theater, classroom, reception. Integers.';
comment on column spaces.service_format_limits is
  'e.g. {"plated": 30, "family_style": 50}. Missing key means no published limit.';

-- ---------------------------------------------------------------------------
-- Claims (the core object — a number with provenance)
-- ---------------------------------------------------------------------------

create table claims (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references venues (id) on delete cascade,
  space_id uuid references spaces (id) on delete cascade,
  kind claim_kind not null,
  layout text,
  value_numeric numeric,
  value_text text,
  currency text default 'USD',
  trust trust_level not null default 'unverified',
  self_contradicted boolean not null default false,
  source_name text not null,
  source_url text,
  retrieved_at date not null,
  service_charge_pct numeric,
  tax_pct numeric,
  raw_text text,
  created_at timestamptz not null default now()
);

create index claims_venue_idx on claims (venue_id);
create index claims_space_idx on claims (space_id);
create index claims_kind_idx on claims (kind);
create index claims_trust_idx on claims (trust);

-- ---------------------------------------------------------------------------
-- Source reliability is per (source, layout), not per source
-- ---------------------------------------------------------------------------

create table source_reliability (
  source_name text not null,
  capacity_layout text not null,
  trusted boolean not null default true,
  notes text,
  primary key (source_name, capacity_layout)
);

-- ---------------------------------------------------------------------------
-- Commute cache (ORS matrix)
-- ---------------------------------------------------------------------------

create table commute_cache (
  id uuid primary key default gen_random_uuid(),
  origin_lat double precision not null,
  origin_lng double precision not null,
  dest_lat double precision not null,
  dest_lng double precision not null,
  mode commute_mode not null,
  duration_seconds integer not null,
  distance_meters integer not null,
  provider text not null default 'ors',
  retrieved_at timestamptz not null default now()
);

create unique index commute_cache_key_idx
  on commute_cache (
    round(origin_lat::numeric, 5),
    round(origin_lng::numeric, 5),
    round(dest_lat::numeric, 5),
    round(dest_lng::numeric, 5),
    mode
  );

-- ---------------------------------------------------------------------------
-- Concierge sessions + calls
-- ---------------------------------------------------------------------------

create table sessions (
  id uuid primary key default gen_random_uuid(),
  status session_status not null default 'created',
  planner_phone text,
  venue_phone text,
  brief jsonb not null default '{}'::jsonb,
  chosen_space_id uuid references spaces (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table calls (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions (id) on delete cascade,
  leg call_leg not null,
  provider text not null default 'retell',
  provider_call_id text,
  status call_status not null default 'queued',
  recording_url text,
  transcript_text text,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index calls_provider_call_id_idx
  on calls (provider_call_id)
  where provider_call_id is not null;

create table call_events (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null references calls (id) on delete cascade,
  provider_event_id text,
  seq integer,
  role text not null,
  text text not null,
  occurred_at timestamptz not null default now()
);

create unique index call_events_provider_event_id_idx
  on call_events (provider_event_id)
  where provider_event_id is not null;

create index call_events_call_idx on call_events (call_id, occurred_at);

create table agent_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions (id) on delete cascade,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);

create index agent_events_session_idx on agent_events (session_id, occurred_at);

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table sessions;
alter publication supabase_realtime add table call_events;
alter publication supabase_realtime add table agent_events;

-- ---------------------------------------------------------------------------
-- RLS: public read on research data; writes via service role
-- ---------------------------------------------------------------------------

alter table venues enable row level security;
alter table spaces enable row level security;
alter table claims enable row level security;
alter table source_reliability enable row level security;
alter table commute_cache enable row level security;
alter table sessions enable row level security;
alter table calls enable row level security;
alter table call_events enable row level security;
alter table agent_events enable row level security;

create policy venues_read on venues for select using (true);
create policy spaces_read on spaces for select using (true);
create policy claims_read on claims for select using (true);
create policy source_reliability_read on source_reliability for select using (true);
create policy sessions_read on sessions for select using (true);
create policy calls_read on calls for select using (true);
create policy call_events_read on call_events for select using (true);
create policy agent_events_read on agent_events for select using (true);

-- commute_cache is internal; service role bypasses RLS
