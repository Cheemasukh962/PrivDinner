# Frontend PRD — Private Dining Finder

Simple build spec. Backend contract is [`CONTRACT.md`](CONTRACT.md). Do not invent new API shapes; if you need a field, ask.

This is a **research and recommendation** UI. Never show the word “booked”. Primary CTA is **Request a hold** / **Send inquiry**.

---

## 1. What the product is

Two ways in:

1. **Voice (demo):** tap Call me → agent phones you → dashboard lights up live.
2. **Typed:** fill a short brief (or tap a scenario chip) → ranked list.

The live dashboard is the hero. One screen during the call. Everything else is click-through.

---

## 2. Screens (only four)

| Screen | Route | Purpose |
|---|---|---|
| Home | `/` | Start a search or start a call |
| Live session | `/live/[sessionId]` | Split pane: transcript + research |
| Results | `/results` | Ranked cards only (also reachable after typed search) |
| Venue | `/venues/[id]?space=` | Full required fields, one venue |

Optional later, not v1: `/compare`. On venue, “Add to compare” can wait.

Scenario chips on Home (and as a one-tap replay on Live):

- Times Square · 50 · 20 min
- Salesforce Tower · 30 · 15 min
- Waikiki reception · 200 · 15 min walk
- Expo dinner · 30 · 15 min walk
- Expo afterparty · 200 · 15 min walk

Chips POST `/api/search` with `scenario_id` from the contract.

---

## 3. Live session — the dashboard

Route: `/live/[sessionId]`

Subscribe to Supabase Realtime: `sessions`, `call_events`, `agent_events` filtered to this session (see contract).

```
┌─────────────────────────────────────────────────────────────┐
│  Leg: Intake    ● Live     30 seated · walk 15 min          │
├────────────────────────────┬────────────────────────────────┤
│  TRANSCRIPT                │  RESEARCH                      │
│                            │  [ Brief ] [ Results ] [ Log ] │
│  Agent  …                  │                                │
│  You    steak, top 5       │  (active tab)                  │
│  Agent  searching…         │                                │
│                            │                                │
│  (auto-scroll, newest      │                                │
│   at bottom)               │                                │
└────────────────────────────┴────────────────────────────────┘
```

**Left — Transcript (always visible)**

- One column of bubbles: `agent` | `human` | `system`.
- Label the human as “You” on intake/relay, “Venue” on verify.
- Show current leg: Intake → Venue call → Relay.
- No waveform required. Text is enough.
- Empty state: “Waiting for the call to connect.”

**Right — Research (three tabs, not one wall)**

### Tab A — Brief

Slot-fill as the agent extracts requirements. Empty slots stay as dashes, then flip to filled.

| Slot | Example |
|---|---|
| Where | Intern Expo, 560 20th St |
| Headcount | 30 |
| Format | Seated dinner |
| Commute | Walk · 15 min |
| Cuisine / vibe | Steak |
| Date | — |

This is the “filling out the requirements” panel. Do not put venue lists here.

### Tab B — Results

Default tab once `POST /api/search` returns (listen for `agent_events` kind `search`).

Show **at most 5 cards**. Not a table. Not every field.

Each card:

1. Rank `01`–`05`
2. Venue name
3. One-line place: neighborhood or street
4. Commute chip: `8 min walk` / `12 min drive`
5. Trust pill: `Verified` · `Likely` · `Needs a call`
6. One fit line: `Mezzanine seats 30 · two sources agree`

That’s it. Click the card → `/venues/[id]?space=[spaceId]&session=[sessionId]`.

Open the venue in a **drawer or new page**, never expand the card in place. Five cards with full room lists will bury the live transcript.

If the planner says “the second one” or picks on the call, highlight that card (border + “Selected on call”).

Collapsed under the cards: `N considered and ruled out` — click opens a short list of name + reason (`too small`, `closed`, `outside walk`). Not on the card grid.

### Tab C — Log

What the bot is doing. Reverse-chrono tool events from `agent_events`:

- `searching steak, 30 seated, 15 min walk from 560 20th`
- `ranked 5 · 3 rejected`
- `calling Third Rail to confirm capacity`

This is the “researching” theater. Keep lines to one sentence.

---

## 4. Home

Keep it short so a planner (or you on stage) can start in one breath.

- Origin (address autocomplete via `POST /api/geocode`)
- Headcount
- Format: Seated | Reception
- Max minutes + mode: Walk (default, disclosed) | Drive
- Primary button: **Find rooms**
- Secondary: **Call me instead** → `POST /api/calls/intake` → go to `/live/[sessionId]`

Typed search goes to `/results?…` with the same card UI as Live → Results.

---

## 5. Results list (typed path)

Same cards as Live → Results. Same click-through rule.

Header must disclose mode: `Walking times · OpenRouteService`.

Sort is the API order. Do not re-sort in the client.

---

## 6. Venue detail — this is where the brief fields live

**Not on the list. Not on the live cards.** One venue at a time.

Layout: sticky header + sections. Use accordion or in-page tabs so it is not one scroll of death.

**Sticky header**

- Name, address
- Trust pill (room-level, the selected space)
- Commute chip
- Actions: `Request a hold` · `Call to verify` (only if trust ≠ verified)

**Section: Fit**

- Rank / score reasons (bullets from `score_reasons`)
- Selected space name + seated / standing
- Format note if it matters (e.g. “Plated only to 30 — family style for 50”)

**Section: Rooms**

- Table or stacked rows: room name, seated, standing, privacy, trust
- Conflicts: show **both numbers** + sources, never average them
- `self_contradicted` → banner: “This venue disagrees with itself. Needs a call.”

**Section: Price**

- Min spend or per-person if we have it
- Own trust pill
- If missing: `Needs a call` — do **not** invent `$$$`
- If `service_charge_pct` / `tax_pct` exist, show quoted vs loaded

**Section: Logistics** (nice-to-haves)

- Menu: link out (`menu_url`), don’t embed a PDF
- Dietary: quote `dietary_notes` or `Not published`
- Email + phone (`events_email`, `events_phone`)
- Closed warning if `is_closed` (Sardi’s pattern): don’t hide the venue; show a red banner with date

**Section: Sources**

- Tiny list: source name, date, link
- This is the trust story. Keep it folded by default.

Back link returns to Live (if `session` query) or Results.

---

## 7. Data mapping (so you don’t guess)

| UI | API |
|---|---|
| Cards | `SearchResponse.results[0..4]` |
| Ruled out | `SearchResponse.rejected` |
| Brief slots | `sessions.brief` + latest search query |
| Transcript | `call_events` Realtime |
| Research log | `agent_events` Realtime |
| Venue page | `GET /api/venues/[id]` plus the card’s `space` / `capacity` / `price` / `commute` |
| Call me | `POST /api/calls/intake` |
| Call to verify | `POST /api/calls/verify` `{ session_id }` |
| Request a hold | `POST /api/inquiry` → show the packet, don’t send to a booking engine |

Until Phase 2 search exists, stub cards from fixtures. Match `RankedCandidate` in `lib/types.ts`.

---

## 8. Visual rules

- Trust color: green verified · amber likely · red/outline needs a call. Use the words, not just color.
- One selected card at a time.
- Don’t show more than 5 recommendations on Live. Extra results can live on `/results`.
- Don’t auto-open venue detail during a live call — user clicks. The transcript must stay on screen.
- Mobile: stack transcript on top (40vh), research below. Demo is desktop-first.

Copy:

- Use “inquiry”, “hold”, “written quote”.
- Never “book”, “booked”, “reservation confirmed”.

---

## 9. v1 out of scope

- Maps
- Live audio player
- Editing transcripts
- Multi-venue compare grid
- Auth
- Booking / Stripe / OpenTable

---

## 10. You can start now

Phase 0 types are frozen. Build against `lib/types.ts`.

Suggested order:

1. Home + scenario chips (can hardcode search payloads).
2. Card component (the only list UI).
3. Venue detail sections.
4. Live split pane with mock `call_events` / `agent_events`, then swap to Realtime.

Live tab default: Brief until the first search event, then Results.
