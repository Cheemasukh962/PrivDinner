# HTTP + data contract (frozen in Phase 0)

If you need a new field, **stop**. Ask to update this file, `lib/types.ts`, and `supabase/migrations/0001_init.sql` together. Do not invent columns or JSON keys.

Types live in [`lib/types.ts`](lib/types.ts). Schema lives in [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql).

## Who owns what

| Path | Phase | Owner |
|---|---|---|
| `lib/types.ts`, this file, `supabase/migrations/`, `lib/supabase.ts`, `.env.example` | 0, then freeze | contract agent |
| `data/`, `scripts/`, `supabase/seed.sql` | 1 | **heavy agent** |
| `lib/trust.ts` `format.ts` `commute.ts` `ranking.ts` `inquiry.ts` `scenarios.ts` | 1 | contract agent |
| `app/api/search` `venues` `compare` `inquiry` `geocode` | 2 | **heavy agent** |
| `app/api/deepgram` `app/api/agent` `lib/dashboard.ts` | 2 | contract agent |
| `app/api/calls` (except extract) `app/api/webhooks` | 3 | **heavy agent** |
| `app/api/calls/[id]/extract` `fixtures/replay/` `README.md` | 3 | contract agent |
| `app/` pages / UI | anytime after Phase 0 | frontend |

## Trust labels

- `verified` — two independent **trusted-for-that-field** sources agree, OR the venue's own events page, OR phone confirmation in last 90 days. Phone always wins.
- `likely` — one credible source, no contradiction.
- `unverified` — inferred, conflicting, absent, or `self_contradicted`. UI copy: **unverified / needs a call**.

Capacity trust and price trust are **independent**.

`self_contradicted = true` can never become `verified` except via a `phone_transcript` claim.

Source reliability is keyed by `(source_name, capacity_layout)` in `source_reliability`. Seed this table:

| source_name | layout | trusted |
|---|---|---|
| venue_site | seated, standing, banquet, reception, theater, classroom | true |
| ggra | seated, standing | true |
| cvent | standing, reception | **false** (Cvent "max" is theater) |
| the_vendry | seated, banquet | **false** (often theater relabeled seated) |
| the_vendry | standing, reception | true |
| tagvenue | seated, standing | true |
| opentable | seated, standing | true |
| wikipedia | * | false |
| phone_transcript | * | true |

Treat Business Travel News, Northstar, Travel Weekly, TravelAge West, Meetings & Conventions as **one** source: `northstar_feed`.

## Validation rules (seed must pass)

Reject / flag, do not silently ingest:

1. `standing_capacity < seated_capacity` for the same space (physically implausible).
2. Sub-room capacity > parent space capacity.
3. Buyout seated/standing < largest constituent room.
4. Garbage values (`sq_ft = 1`, null name).
5. Closed venues: set `is_closed = true` and keep them. They are warnings, not deletes.

Write flagged rows to `data/quality-report.json`.

## Commute

Default mode is **walk**. Always return both duration and distance, and a human `mode_disclosed` string (example: `"Walking times from OpenRouteService pedestrian routing"`). Driving is a request toggle, never assumed.

Use ORS matrix. Cache in `commute_cache`. Haversine fallback only if ORS fails; mark `source: "haversine"`.

Addresses with `address_trust = 'unresolved'` are excluded from geo-filtered results and counted in `coverage.unresolved_address_count`.

## Ranking

Hard filters, in order: `is_closed`, `eligibility_restriction` present, event format vs seated/standing, commute over limit, room too small for headcount (use standing for `reception`, seated for `seated`), `service_format_limits` that forbid the requested meal style.

Then score:

- Capacity fit 30%
- Evidence trust 25%
- Commute 20%
- Corporate readiness 15% (AV, screen, private entrance, events contact)
- Price defensibility 10%

Return rejected candidates with a `reason` from `RejectReason`.

## Routes

All JSON. No auth in the demo (RLS allows public SELECT; writes use the service role).

### `POST /api/search`

Request: `SearchRequest`. Response: `SearchResponse`.

Every required brief field must be present or explicitly `needs_a_call` / null with trust `unverified`:

- venue name + address
- rooms with seated and standing capacity
- commute distance **and** time + mode
- trust label per room (not per venue)
- price signal with its own trust (absence → `needs_a_call: true`, never invent `$$`)

Nice-to-haves when available: `menu_url`, `dietary_notes`, `events_email`, `events_phone`, `score_reasons`.

### `GET /api/venues/[id]`

Response: `VenueDetailResponse` (venue + all spaces + all claims).

### `POST /api/compare`

Request: `{ "space_ids": string[] }` (2–4). Response: `CompareResponse`.

### `POST /api/inquiry`

Request: `InquiryRequest`. Response: `InquiryResponse`. This is an **inquiry packet**, never a reservation. Body must say "request a hold and a written quote". Never the word "booked".

### `POST /api/geocode`

Request: `{ "query": string, "focus"?: { lat, lng } }`. Response: `GeocodeResponse`.

### Voice (Phase 2 stubs / Phase 3 live)

- `GET /api/deepgram/token`
- `GET /api/agent/config?persona=intake|verify`
- `POST /api/agent/tools/search_spaces` — body is `SearchRequest`, returns `SearchResponse`
- `POST /api/agent/tools/get_venue` — `{ venue_id }`
- `POST /api/agent/tools/select_space` — `{ session_id, space_id | ordinal }`
- `POST /api/agent/tools/log_confirmation` — `{ session_id, space_id, fields }`
- `POST /api/agent/tools/build_inquiry` — `InquiryRequest`

### Calls (Phase 3)

- `POST /api/calls/intake` `{ to_phone }` → starts session + leg 1
- `POST /api/calls/verify` `{ session_id }`
- `POST /api/calls/relay` `{ session_id }`
- `GET /api/sessions/[id]`
- `POST /api/webhooks/retell` — verify signature; append `call_events` idempotently via `provider_event_id`
- `POST /api/calls/[id]/extract` — mine transcript, insert `phone_transcript` claims, promote trust

## Realtime channels (Supabase)

Subscribe to postgres changes:

- `sessions` filter `id=eq.{sessionId}`
- `call_events` filter via call ids on the session
- `agent_events` filter `session_id=eq.{sessionId}`

Channel names for the dashboard helper: `session:{id}`.

## Scenario presets (`scenario_id`)

| id | origin | headcount | format | max min | mode |
|---|---|---|---|---|---|
| `times-square-50` | 1560 Broadway, New York, NY 10036 | 50 | seated | 20 | walk |
| `salesforce-30` | 415 Mission St, San Francisco, CA 94105 | 30 | seated | 15 | walk |
| `waikiki-200` | 2005 Kalia Rd, Honolulu, HI 96815 | 200 | reception | 15 | walk |
| `expo-30` | 560 20th St, San Francisco, CA 94107 | 30 | seated | 15 | walk |
| `expo-200` | 560 20th St, San Francisco, CA 94107 | 200 | reception | 15 | walk |

Expo 30 expected top: Ungrafted Mezzanine, Piccino Norietta. Expo 200 expected top: Building 12 / Midway / Pier 70. Same pin, ranking must flip.

## Seed must-haves (heavy agent, Phase 1)

Closed-but-listed warnings: Sardi's, Ruth's Chris Midtown, Casa Nonna, Top of Waikiki, Shore Bird.

Conflicts to store as two claims, not one smoothed number: Ungrafted 100 vs 118; Hilton Village Green 250 vs 150; Royal Hawaiian Ocean Lawn 2000 vs 800; Blue Fin Collector's 14/24/15; Hard Rock two PDFs; Charlie Palmer buyout 95 vs dining room 90.

Hard filters: Hale Koa `eligibility_restriction`; Dos Caminos `service_format_limits.plated = 30`; RumFire max standing 125; Duke's max 90; Miller & Lux ~20 min from Expo (outside 15).

Do not geocode GGRA names outside SF bbox lon -122.55/-122.35, lat 37.70/37.84. Ambiguous names → `address_trust = 'unresolved'`.
