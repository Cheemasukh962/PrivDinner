---
name: Private Dining Finder
overview: A Next.js + Tailwind + Supabase private dining research tool that ranks candidates for 30-200 person groups and labels every capacity and price claim as verified, likely, or needs-a-call. Built in four phases so a heavy-lifting agent can own seed data and PSTN while this agent owns the shared contract, ranking, and voice prompts. Merge after each phase.
todos:
  - id: p0-contract
    content: "PHASE 0 (this agent, first, blocking): scaffold Next.js + Tailwind + Supabase client, schema migration, lib/types.ts + CONTRACT.md HTTP/Realtime types, .env.local.example. Do not start Phase 1 until this lands."
    status: completed
  - id: p1-heavy-seed
    content: "PHASE 1 HEAVY (other agent): ingest GGRA + seed Expo/NYC/Waikiki + validation script. Owns data/, scripts/, supabase/seed.sql only."
    status: completed
  - id: p1-small-domain
    content: "PHASE 1 SMALL (this agent, parallel): lib/trust.ts, format.ts, commute.ts, ranking.ts, inquiry.ts, scenarios.ts. Owns lib/ only. No seed files."
    status: completed
  - id: p1-merge
    content: "PHASE 1 MERGE: combine seed + domain, run validation, confirm types still match schema."
    status: completed
  - id: p2-heavy-search
    content: "PHASE 2 HEAVY (other agent): POST /api/search, GET /api/venues/[id], POST /api/compare, POST /api/inquiry, POST /api/geocode; curl-verify all four scenarios including Expo 30-vs-200 flip. Owns app/api/search, venues, compare, inquiry, geocode."
    status: completed
  - id: p2-small-voice-contract
    content: "PHASE 2 SMALL (this agent, parallel): GET /api/deepgram/token, GET /api/agent/config, tool stubs, dashboard Realtime contract. Owns app/api/deepgram, app/api/agent, lib/dashboard.ts."
    status: completed
  - id: p2-merge
    content: "PHASE 2 MERGE: wire agent tools to real search, confirm frontend can render ranked results."
    status: completed
  - id: p3-heavy-calls
    content: "PHASE 3 HEAVY (other agent): sessions state machine, POST /api/calls/intake|verify|relay, Retell webhook. Owns app/api/calls and app/api/webhooks."
    status: pending
  - id: p3-small-extract-readme
    content: "PHASE 3 SMALL (this agent, parallel): extract + replay mode + README. Owns app/api/calls/[id]/extract, fixtures/replay, README.md."
    status: completed
  - id: p3-merge
    content: "PHASE 3 MERGE: end-to-end concierge demo on one phone, then freeze for Expo."
    status: pending
isProject: false
---

# Private Dining Finder

## Build in phases

Two agents, one repo, no overlapping files. This agent does the small/contract work. The other agent does the heavy data and PSTN work. Merge after every phase before starting the next.

```mermaid
flowchart TD
  p0["Phase 0: this agent — scaffold, schema, CONTRACT.md"]
  p1h["Phase 1 heavy: seed NYC SF Waikiki"]
  p1s["Phase 1 small: trust ranking commute"]
  m1[Merge 1]
  p2h["Phase 2 heavy: search API + curl verify"]
  p2s["Phase 2 small: Deepgram config + dashboard contract"]
  m2[Merge 2]
  p3h["Phase 3 heavy: Retell three-leg calls"]
  p3s["Phase 3 small: extract replay README"]
  m3[Merge 3 freeze]
  p0 --> p1h
  p0 --> p1s
  p1h --> m1
  p1s --> m1
  m1 --> p2h
  m1 --> p2s
  p2h --> m2
  p2s --> m2
  m2 --> p3h
  m2 --> p3s
  p3h --> m3
  p3s --> m3
```

**Hand the other agent a branch plus `CONTRACT.md` after Phase 0.** It should not invent types, table columns, or API shapes. If it needs a new field, it stops and we add it to the contract first.

### File ownership (do not cross)

| Path | Owner |
|---|---|
| `lib/types.ts`, `CONTRACT.md`, `supabase/migrations/`, `.env.local.example`, `lib/supabase.ts` | this agent, Phase 0, then freeze |
| `data/`, `scripts/`, `supabase/seed.sql` | heavy agent, Phase 1 |
| `lib/trust.ts`, `lib/format.ts`, `lib/commute.ts`, `lib/ranking.ts`, `lib/inquiry.ts`, `lib/scenarios.ts` | this agent, Phase 1 |
| `app/api/search`, `app/api/venues`, `app/api/compare`, `app/api/inquiry`, `app/api/geocode` | heavy agent, Phase 2 |
| `app/api/deepgram`, `app/api/agent`, `lib/dashboard.ts` | this agent, Phase 2 |
| `app/api/calls` except extract, `app/api/webhooks` | heavy agent, Phase 3 |
| `app/api/calls/[id]/extract`, `fixtures/replay/`, `README.md` | this agent, Phase 3 |
| `app/` pages and UI components | you, frontend, any time after Phase 0 types exist |

### Phase 0 — contract (this agent, blocking)

Small, must land first. Output:

- Next.js App Router + Tailwind scaffold
- `supabase/migrations/0001_init.sql` exactly as specified in the schema section
- `lib/types.ts` — Venue, Space, Claim, SearchRequest, SearchResponse, Session, CallEvent
- `CONTRACT.md` — every HTTP route, request/response JSON, Realtime channel names
- `.env.local.example` with `SUPABASE_*`, `ORS_API_KEY`, `DEEPGRAM_API_KEY`, `RETELL_API_KEY`, `RETELL_WEBHOOK_SECRET`

Give this commit to the other agent as its starting point.

### Phase 1 — parallel

**Heavy agent prompt (paste this):** implement GGRA ingest + Expo/NYC/Waikiki seed + validation. Read `CONTRACT.md` and `supabase/migrations/0001_init.sql` and do not change them. Write only `data/`, `scripts/`, `supabase/seed.sql`. Seed must include the closed-venue warnings, self-contradicted claims, Hale Koa eligibility block, Ungrafted 100-vs-118, Village Green 250-vs-150, Dos Caminos plated-30, and the listed rejects.

**This agent:** `lib/trust.ts` through `lib/scenarios.ts`. Pure functions, no API routes, no seed files. Ranking hard-filters closed, eligibility, format, commute, then scores.

**Merge 1:** run the validation script against the seed, then run ranking against the four scenario fixtures in memory. If types drifted, fix the contract, not the seed.

### Phase 2 — parallel

**Heavy agent:** search/compare/inquiry/geocode routes. Curl all four scenarios. Expo 30 must rank Ungrafted/Piccino; Expo 200 must flip to Building 12/Midway/Pier 70. Every required brief field present or labeled `needs a call`.

**This agent:** Deepgram token + agent config (intake vs verify personas, keyterms, no-hallucination prompt) and dashboard Realtime contract. Tool handlers can stub until Merge 2, then point at `/api/search`.

**Merge 2:** voice tools call real search. Frontend can render ranked results from `POST /api/search`.

### Phase 3 — parallel

**Heavy agent:** three-leg Retell flow (`intake` / `verify` / `relay`) plus signed webhook. Hold-request language only, never "booked."

**This agent:** transcript extract that writes `phone_transcript` claims, replay fixture for on-stage fallback, README with trust rubric, ranking formula, inquiry-not-booking scope, and the SF-vs-NYC coverage asymmetry.

**Merge 3:** one-phone demo works. Freeze for Expo.

## The differentiator

Every competitor (Tagvenue, The Vendry, Peerspace, EventUp, OpenTable Private Dining) answers "what venues exist?" None answer **"can I trust this number?"** Corporate planners get burned because listed capacities are marketing maximums, min-spends are stale, and the room may not exist at that size anymore.

So the core object in this app is not a venue, it is a **claim with provenance**. Every capacity and price number carries a trust label, a source URL, a retrieval date, and, when two sources disagree, both values plus a downgrade. Unverified claims get a one-click "Call to verify" that dials the venue with a Deepgram voice agent and writes the answer back as a new, higher-trust claim.

Real examples already confirmed in research that this model surfaces and competitors hide:

- **Sardi's** has been closed since June 2026 for a gut renovation, and OpenTable still advertises "private rooms for parties from 50-650 guests" with a named contact and a working phone number. This is the whole argument in one venue.
- **Ungrafted** buyout is "up to 100" on its own site but "118 seated" on The Vendry. A genuine conflict, so it renders as `likely` showing both numbers, not a confident 118.
- **Third Rail** is a 2-minute walk from the Expo and openly offers buyouts, but publishes **no capacity anywhere**. It ranks as a strong-fit candidate flagged `needs a call` rather than being silently dropped.
- **Harmonic Brewing Thrive City** does not take group bookings within 2.5 hours of a Chase Center event. A real availability constraint no aggregator models.

## Trust rubric

- `verified` — two independent sources agree, OR the venue's own events page states it, OR confirmed by phone in the last 90 days. Phone confirmation always wins.
- `likely` — one credible source (industry directory, venue site) with no contradiction, or a stale phone confirmation.
- `unverified / needs a call` — inferred, conflicting, or absent. Never silently guessed.

Price signal uses the identical ladder, tracked separately from capacity. A venue can be `verified` on capacity and `needs a call` on min-spend, which is the common real-world case.

### Source reliability is per-field, not per-source

The Waikiki research surfaced two systematic defects in the big commercial venue databases that make a naive "two sources agree" rule actively dangerous:

- **Cvent publishes no standing-reception column at all.** Its "Maximum capacity" equals the theater figure on every row. Ingesting it as a reception number systematically overstates standing capacity.
- **The Vendry's "Max Seated" is derived from theater capacity** at multiple properties. For the Sheraton's Hawaii Ballroom it reports 3,700 seated when the true banquet-rounds figure is 2,460, overstating seated capacity by 1,240.

So `claims` carries source reliability scoped to `(source, capacity_layout)` rather than a single per-source trust score. The Vendry is credible for `standing` and untrusted for `seated`; Cvent is untrusted for `standing` entirely. Two sources "agreeing" only counts when both are trusted for that specific field, which prevents a category error from laundering itself into a `verified` label.

Also treat Business Travel News, Northstar, Travel Weekly, TravelAge West, and Meetings & Conventions as **one** source, not five. They share a common feed, so their agreement is not independent corroboration. Operator-published capacity charts with an explicit Reception column are the only fully trustworthy class.

### Self-contradiction is its own trust tier

The NYC research found that the worst conflicts are not between a venue and an aggregator, they are between a venue and *itself*. Hard Rock Cafe hosts two official capacity PDFs on the same domain that disagree on all four of its rooms. Blue Fin publishes 14, 24, and 15 seats for its Collector's Room across three venue-controlled pages, and that error then propagates arithmetically into its combined-room figure (65 + 14 = 79 versus 65 + 24 = 90, both of which are published). Charlie Palmer lists its main dining room at 90 seated and its **full-floor buyout** at 95 seated, which cannot both be true.

When a venue contradicts its own published materials there is no authoritative number to find, so `claims` carries a `self_contradicted` flag that is strictly worse than ordinary cross-source disagreement. Those claims can never reach `verified` by any path except a phone call, which turns the voice agent from a nice demo into the only actual resolution mechanism.

### Reject physically impossible values

Aggregator records fail basic sanity checks often enough to need a validation pass at ingest. Real examples found: Osteria La Baia listed at max seated 140 with max standing 45, Scarpetta at 180 seated / 165 standing, and Outrigger's Ali'i Deck at 30 reception / 40 banquet. Standing capacity below seated capacity for the same room is not physically plausible. Loi Estiatorio's record reads "Square Feet: 1 ft2."

So ingest rejects and flags any row where `standing < seated`, where a sub-room exceeds its parent, or where a buyout is smaller than its largest constituent room. Flagged rows land in a data-quality report rather than silently poisoning the rankings.

## Data strategy

Four sources, all real, in descending trust order:

1. **Operator capacity charts** — the highest-trust class, because they publish an explicit Reception column alongside banquet, theater, and classroom. Confirmed available for Hilton Hawaiian Village (`hiltonhawaiianvillage.com/gather/capacity-charts/`, ~55 indoor rooms plus a separate outdoor table), Halekulani, Sheraton Waikiki, Moana Surfrider, Outrigger Reef, Outrigger Waikiki, and Prince Waikiki.
2. **GGRA Private Dining Guide** (`ggra.org/private-dining-guide`) — the answer to "is there a dataset?" A Golden Gate Restaurant Association member directory with ~130 SF venues, room-by-room capacities, and booking emails. Already retrieved and parsed locally. This is the SF backbone.

   San Francisco turns out to be uniquely lucky here. **No NYC or Hawaii association equivalent exists.** The NYC Hospitality Alliance, the structural analog to GGRA, publishes only a District Dining Guide listing restaurant names with each council member's favorite dish, and a legal compliance handbook. Neither contains a single capacity. The closest NYC analogs are Private Dinner List (292 venues, but capacity buried in free-text prose and no addresses), the Times Square Alliance directory (no capacity field, though prose descriptions sometimes carry one), and the Rockefeller Center Private Events Guide PDF, which is properly structured but covers one property. Hawaii's is Meet Hawai'i / HVCB, which is thinner still. This asymmetry is worth stating in the README, because it explains why SF coverage is broad and the other two cities are deep-but-narrow.
3. **Venue events pages** — hand-verified for the ~12 Expo-area and required-scenario venues, giving second-source agreement and promoting them to `verified`.
4. **The Vendry / SFPDV / Cvent** — cross-reference layer, subject to the per-field reliability rules above. Agreement promotes only when both sources are trusted for that field; disagreement downgrades to `likely` and records both values.
5. **Phone, via the voice agent** — the trump card, written back at runtime.

### GGRA ingest script

`scripts/ingest-ggra.ts` parses the guide into venues, spaces, and claims. The guide has no street addresses, so geocoding is by name:

- Query ORS/Pelias geocode with `focus.point` on SF and `boundary.rect` set to the SF bbox (lon -122.55/-122.35, lat 37.70/37.84); fall back to Nominatim with a 1 req/sec throttle and a real User-Agent.
- Accept only results inside that bbox above a confidence floor. Anything ambiguous (`Flores`, `Copra`, `Wilder`) gets `address_trust = 'unresolved'` and is excluded from geo-filtered search while staying in the DB.
- Surface the unresolved count in the UI as a data-coverage note. Applying the trust model to its own pipeline is a feature, not an apology.
- Capacity strings are messy and varied ("Norietta Room 36", "80+", "10-500", "Full buyout 125 seated / 270 standing"), so the parser emits `{seated, standing, is_minimum, raw_text}` and always keeps `raw_text` for display.

## Scenarios

The three required, plus the Expo demo, as preset chips:

- **50 people, Times Square NYC, under 20 min** — research complete, see the NYC seed below. Walking mode works for most of this set; driving disclosed as the toggle.
- **30 people, Salesforce Tower (415 Mission St), under 15 min** — deep FiDi/SoMa coverage from GGRA: 25 Lusk (PDR 35 seated, Lower Lounge 80 seated / 250 standing), Perbacco (Barolo 18, Barbaresco 40, Mezzanine 70), Prospect (Private Room 50, Buyout 200), One Market (Club and Atrium 40 each / 80 combined, Pavilion 500+), Boulevard (L'Avenue 52 seated / 70 standing), Wayfare Tavern (Sequoia 50 seated / 80 standing), EPIC Steak, Waterbar, Osso Steakhouse, Mastro's. Deliberate near-misses that must be correctly rejected for a 30-person seated dinner: The Vault Garden steakhouse PDR (24), Gozu PDR (12), Flour + Water Test Kitchen (10).
- **200 people, reception, Hilton Hawaiian Village Waikiki, under 15 min walk** — research complete, see the Waikiki seed below. The format filter and the walk filter both do real work here: only 7 of 12 researched venues actually pass a 15-minute pedestrian route.
- **NEW: Expo demo, 560 20th St (YC Dogpatch HQ), 15 min walk**, in two variants at the same pin.

### Expo cluster seed (confirmed data)

- **Third Rail Bar**, 628 20th St, ~2 min walk. Buyouts and seated reservations offered, capacity unpublished. (415) 252-7966, info@thirdrailbarsf.com. The live call target.
- **Historic Pier 70 Event Space**, 555 20th St, ~1 min. Indoor 650, outdoor 1,000, combined 1,650.
- **Building 12 at Pier 70**, 420 22nd St, ~3 min. 60,000 sq ft, capacity 2,700, 50k sq ft ground floor plus mezzanine.
- **Piccino / Bar Piccino**, 1001 Minnesota St, ~7 min. Guest House 24, Nora 18, Violetta 18, Norietta combined 36 seated / 50 standing, Main Dining Room 65 seated, full bar 75, Bill's Gym 30 reception. Events@piccino.com. GGRA and the venue's own page agree, so `verified`.
- **Ungrafted**, 2419 3rd St, ~8 min. Mezzanine 30 seated, dining-room portion 12, buyout 100 vs 118 (conflict). events@ungraftedsf.com, (415) 814-2129.
- **Wolfsbane**, 2495 3rd St, ~8 min. Michelin-starred, has a PDR, capacity unpublished, so `needs a call`.
- **The Midway**, 900 Marin St, ~15 min. Main Room 1,500 standing / 700 theatre / 400 banquet, Gods and Monsters 350/150/90, Gallery 250 standing, Patio 400/170/150, CarreSel 175/100/70, Observatory 200/110/88.
- **Harmonic Brewing Thrive City**, 7 Warriors Way, ~16 min. Groups 20-300, buyouts, (415) 966-7128, plus the Chase Center blackout caveat.
- **Miller & Lux**, 700 Terry A Francois Blvd, ~20 min walk, so it **fails** the 15-min filter and appears in "just outside your radius" with the reason stated. Lounge 14 seated, PDR 25 seated / 30 standing, full buyout 125 seated / 270 standing. events@millerandluxrestaurant.com, (415) 872-6694.

The 30-person variant should rank Ungrafted Mezzanine and Piccino Norietta at the top on verified exact fit, with Third Rail flagged for a call. The 200-person variant should flip entirely to Building 12, Midway Main Room, and Pier 70. Same pin, different answer, which proves the ranking is real and not a static list.

### Waikiki seed (confirmed data, 200-person reception)

Walking times are pedestrian-routed from 2005 Kalia Rd. Reception (standing) capacity is the operative number, and it is stored separately from banquet (seated) throughout.

**Passes the 15-minute walk:**

- **Hilton Hawaiian Village**, 2005 Kalia Rd, on-site. Best 200-standing fits: Honolulu Lanai 300, Rainbow Suite 273, Village Green 250-or-150 (conflict), Tapa III 506, Honolulu Suite 439. Full chart of ~25 rooms available. hnlhv-catering@hilton.com, (808) 949-4321. Dietary is the best in the dataset: catering menus carry item-level Vegetarian, Vegan, and "No added gluten" icons.
- **Prince Waikiki**, 100 Holomoana St, 0.41 mi / 7.7 min. Pi'inaio Ballroom 920 reception, Pi'inaio 1 and 2 at 460, Muliwai Deck 300. Unusually clean three-source agreement.
- **Halekulani**, 2199 Kalia Rd, 0.62 mi / 11.9 min. Courtyard 600, Ballroom 500, Hau Terrace and Lanai 300-or-360 (conflict), Ballroom I 290.
- **Outrigger Reef**, 2169 Kalia Rd, 0.62 mi / 11.9 min. Only Ae Kai Courtyard (500 reception) clears 200; everything else caps at 180.
- **Sheraton Waikiki**, 2255 Kalakaua Ave, 0.70 mi / 13.2 min. The Edge Pool Deck 1,800, Helumoa Playground 800, Lanai Room 500, Honolulu Suite 400. Marriott publishes an average reception rate of $125 per person.
- **Hale Koa Hotel**, 2055 Kalia Rd, 0.30 mi / 5.8 min. DeRussy Hall 500 reception, Banyan Tree Showroom 300, published cocktail reception at $43 per person with a 40-guest minimum. **Eligibility-blocked, see below.**
- **Hawai'i Convention Center**, 1801 Kalakaua Ave, 0.74 mi / 14.0 min. Large but publishes no true reception figure; its "maximum capacity" is a theater number.

**Fails the walk, so these become rejects with a stated reason:** The Royal Hawaiian 17.3 min, Sky Waikiki 17.2 min, Outrigger Waikiki / Duke's 18.9 min, Moana Surfrider 20.4 min, Tiki's Grill and Bar 28.4 min.

**Other verified rejects:** RumFire's largest single space is 125 standing (buyout exists at $40,000++ with no published headcount). Duke's Barefoot Bar is not offered as a private space at all; Duke's caps at 90 via Ali'i Lanai plus Makai Pool Deck. Top of Waikiki closed permanently in June 2020 and Shore Bird closed in September 2017, so both must be seeded as closed to prove stale listings get caught.

### NYC seed (confirmed data, 50-person seated dinner)

Center pin 1560 Broadway. Strongest records first, ranked by how well-corroborated the capacity is.

- **Blue Fin**, 1567 Broadway at W 47th. West Room **65 seated / 120 cocktail**, agreeing across five sources including a dated banquet menu PDF. The cleanest verified record in the whole project. Also publishes a real dietary statement covering vegetarian, vegan, and gluten-free. (212) 918-1400. Note its other rooms are a mess, see below.
- **Gallaghers Steakhouse**, 228 W 52nd. Second-floor Trophy Room 95 seated / 125 standing across four sources, own private entrance, A/V included. Publishes an allergy-accommodation statement. (212) 586-5000.
- **Bond 45**, 221 W 46th. The Villa 50 seated / 70 standing on three sources; Bond Bar Below and Main Floor at 200; full buyout 400. banquets@thefiremangroup.com, (212) 265-0100.
- **Del Frisco's Double Eagle**, 1221 Ave of the Americas. Wine Cellar 80 seated / 100 cocktail and Lounge 65 seated / 75 cocktail, both two-source, both with A/V-reduced capacities published separately. cmigliorelli@dfrg.com, (212) 575-5129.
- **Aureole**, 135 W 42nd. Liberty Room 80 seated / 100 standing, Halo Room 70, main dining room 60, buyout 200 seated / 300 standing. tyoung@charliepalmer.com, (212) 466-0752.
- **Carmine's**, 200 W 44th. Sinatra Room 230 seated / 275 standing and Jimmy Durante 200 seated, both venue-confirmed; semi-privates at 60, 40, 30, 28 seated from OpenTable only. Publishes full beverage package pricing ($30 to $70 per person) plus 8.875% tax and a 5% administrative fee. Parties44@carminesnyc.com.
- **Havana Central**, 151 W 46th. Mezzanine 100 seated, VIP 30, Glass Room 20-25. **Rare published minimum spend**: $5,000 Mezzanine, $1,500 VIP, $1,200 Glass Room, identical all seven days. (212) 398-7447.
- **Dos Caminos**, 1567 Broadway. Private Room exactly 50 seated, and the most completely published pricing in the dataset: $65 per person dinner, $125-$190 per person reception packages, itemized station and platter pricing. Events line (212) 331-0328. Carries a decisive catch, see below.
- **Charlie Palmer Steak IV**, 6 Times Square. The Salon 100 banquet / 160 reception / 2,200 sq ft, Library 36 seated, Library Foyer 30.
- **Bar SixtyFive**, 30 Rockefeller Plaza. 130 seated across four sources, reception 190 or 182 or 185 depending on source. events@rainbowroom.com, (212) 632-5000.
- **Nobu Fifty Seven**, 40 W 57th. Uni Room 10-60 seated, two-source. Publishes real booking rules: interactive stations need 40 guests minimum, reception packages need 20 and cap at 2 hours, the bar is buyout-only. nyc.events@noburestaurants.com.
- **Le Bernardin**, 155 W 51st. Les Salons Bernardin 60 seated per the venue and 80 per five other sources. kburroughs@le-bernardin.com, (212) 554-1108.
- **Hard Rock Cafe**, 1501 Broadway. New York Room 110-or-120 seated, Live Venue 265-or-350 seated / 550 reception, buyout 708 seated / 1,200 reception.
- **Gabriel Kreuther**, 41 W 42nd. Stork and Grace combined 80 seated / 150 standing, but every per-room number comes from The Vendry alone. Events@gknyc.com.
- **Hurley's Saloon**, 232 W 48th. Oak Room 60 seated, Library 40, buyout 225, and **$1,900 for 50 guests** with a $38 per-person prix fixe published on Eventective. Zero venue-controlled capacity sources. info@hurleysnyc.com, (212) 765-8981.
- **The View**, Marriott Marquis, 1535 Broadway. Restaurant 12-200 seated, Bar and Lounge 15-300 reception, full buyout 575. Venue-only sourcing. NYMarquisRestaurantEvents@marriott.com.

**Rejects with stated reasons:** Bryant Park Grill states in its own brochures that it has no private dining rooms at all and sells buyouts at 150-250 with a 24% administrative charge, so it is economically disqualified for 50. Edison Ballroom's own site says most events host 150 or more and its smallest seated banquet is 350. Osteria La Baia's largest named private space is 25 seated. Scarpetta and Toshi's are outside the radius in NoMad and Flatiron. Junior's, Playwright Tavern, and Loi Estiatorio publish no usable private capacity at all.

### The NYC finding that proves the whole thesis

Three venues in this dataset are closed, and the major platforms still present them as bookable with full capacity data:

- **Sardi's**, 234 W 44th, closed June 24 2026 for a multi-month renovation and reopening in fall 2026 under a new operating partner. OpenTable still advertises "private rooms for parties from 50-650 guests" **with a named contact and phone number**. PartyCache still shows an active "Book this Space" button. The Vendry still publishes floor-by-floor capacities. A planner searching today would call a named person about a room in a gutted building.
- **Ruth's Chris Midtown**, 148 W 51st, closed April 2023. NYC Tourism flags it "Out of Business" while on the same page still publishing "three private dining rooms that seat up to 130 guests." The Vendry keeps a live listing. One aggregator shows an "Open now" indicator with a June 2026 timestamp.
- **Casa Nonna**, 310 W 38th, permanently closed in 2025. Its domain stays live because the brand still operates in Aruba, so aggregators serve Aruba private-events copy attached to the dead New York listing.

Sardi's closed seven weeks before this research. Nothing makes the case for provenance and a retrieval date better than a competitor confidently handing a planner a phone number for a construction site, so `is_closed` and `closure_verified_at` are first-class fields and closed venues render as an explicit, cited warning rather than being quietly dropped.

### Three Waikiki cases that showcase the trust model

- **Hilton's own Village Green is the flagship example.** The resort's capacity chart says 250 reception; hilton.com says 150. Both are Hilton-controlled. At 250 the room fits this event and at 150 it does not, so the conflict is decision-changing rather than cosmetic. This is the single best on-screen demonstration of why a labeled range beats a confident number.
- **The Royal Hawaiian contradicts itself on one page.** Its Ocean Lawn is listed at 2,000 reception in the capacity table and 800 reception in the venue description directly below it, a 2.5x spread. Its Monarch Terrace, at "up to 200 for evening cocktails," is the best exact match for this scenario at the property and appears on exactly one source while being absent from the hotel's own chart.
- **Hale Koa is eligibility-blocked, not capacity-blocked.** It is a DoD Armed Forces Recreation Center on Fort DeRussy. Non-military guests must be both sponsored **and** accompanied by an eligible ID holder, so a civilian corporate group cannot self-book at all. It is the closest and cheapest qualifying venue on paper and it is unbookable in practice, which no aggregator will tell you.

### Two new schema requirements from this research

- **`venues.eligibility_restriction`** — a hard filter, not a note. Hale Koa's military-sponsorship rule and the permit venues below are disqualifying for a normal corporate planner, and burying that in free text would be the exact failure mode this tool exists to prevent.
- **True-cost price modeling.** A planner told "$125 per person" at the Sheraton actually pays materially more. Hilton Hawaiian Village charges a 26% service charge indoors and 28% outdoors plus 4.712% GE tax, with a $10 per-person surcharge under 30 guests and a 120-minute service cap. So `claims` of kind `min_spend` and `price_tier` carry optional `service_charge_pct` and `tax_pct`, and the UI shows both the quoted and the loaded figure. Duke's is the cautionary tale on staleness: its published venue fee for 25-50 guests tripled from $1,000 in 2019 to $3,000++ in 2023, which is exactly why price claims carry a retrieval date.

### Permit venues (outdoor, and a great near-miss)

Duke Kahanamoku Beach and Fort DeRussy Beach Park are genuinely bookable and both pass the walk, but they need `requires_permit` plus a jurisdiction field, because in Waikiki the sandy beach is **State DLNR** jurisdiction while the adjacent park is **City and County**, and a planner who applies to the wrong body loses weeks. There is a direct precedent for this exact headcount: the state approved a 200-person corporate team-building event on Duke Kahanamoku Beach in June 2022. The catch that makes it a perfect near-miss is that the permit served **no food and no alcohol on the beach** and required speakers to face the hotel, which disqualifies it for a happy hour. Looks ideal, fails on a constraint found only in a state land-board document.

## Ranking

Hard filters first: event format (seated vs reception), commute within limit, room capacity headroom, `eligibility_restriction`, and permanently-closed status. Then a weighted score:

- Capacity fit 30% — penalize both too-small and cavernous-for-30; a 36-seat room for 30 people beats a 400-seat hall.
- Evidence trust 25% — `verified` outranks a better-on-paper `unverified`, and the UI says why.
- Commute 20%.
- Corporate readiness 15% — A/V, presentation screen, private entrance, dedicated events contact. Piccino's Violetta and Nora both have presentation screens, which matters for an offsite.
- Price defensibility 10%.

Rejected candidates appear in a collapsed "considered and ruled out" list with the specific failing reason. Planners need to see what was excluded to trust what was included.

## Required result data coverage

Every field the brief asks for, and where it comes from. This mapping is the acceptance criteria for `POST /api/search`.

- **Venue name and address** — `venues.name`, `venues.address`. For GGRA-ingested venues the address is geocoded by name and carries its own `address_trust`.
- **Private rooms with each room capacity** — `spaces` rows, one per named room. Capacity is stored as a `capacities` jsonb map keyed by layout (`seated`, `standing`, `banquet`, `theater`, `classroom`, `reception`), with `seated_capacity` and `standing_capacity` promoted to indexed integer columns for fast filtering, plus the original `raw_text`. The jsonb map exists because hotel capacity-chart PDFs publish a full layout grid per room rather than a seated/standing pair, so this absorbs the Waikiki resort data without a migration. Keeping seated and standing distinct is what makes the 200-person reception scenario filter correctly.
- **Commute** — both distance and time returned, from the ORS matrix via `commute_cache`, with `mode` stated explicitly in the response and rendered in the UI.
- **Trust label** — `claims.trust` resolved per claim, surfaced per room, not per venue, so one room can be verified while another needs a call.
- **Price signal** — `claims` of kind `min_spend` or `price_tier`, carrying an independent trust label on the same ladder. Absence is displayed as `needs a call`, never as "$$". Coverage is genuinely sparse: almost no venue publishes a dollar minimum on its own site, and in the NYC set structured minimums came only from Tagvenue and Eventective (Havana Central at $5,000 / $1,500 / $1,200 by room, Hurley's at $1,900 for 50 guests). Where full per-person pricing exists it is on venue-hosted PDFs, as with Dos Caminos at $65 per person for dinner and $125-$190 for reception packages. So min-spend is the field the phone call most often has to resolve.
- **Service-format capacity is separate from room capacity.** Dos Caminos' private room seats 50, but its own banquet menu caps *plated* service at 30 guests, so a 50-person seated dinner there must be family style. Raw capacity says yes while service format says no, which means `spaces` needs a `service_format_limits` map and the ranking has to filter on it. Missing this would recommend a room that cannot deliver the meal the planner asked for.
- **Menus** (nice-to-have) — `venues.menu_url`, preferring a group or banquet menu over the à la carte menu.
- **Dietary accommodations** (nice-to-have) — `venues.dietary_notes` with the source quote, since a planner needs the venue's own words to rely on it.
- **Contact info** (nice-to-have) — `venues.events_email` and `venues.events_phone`. The GGRA directory supplies a booking email for essentially every SF venue, which is why coverage on this field is unusually good.
- **Ranking by best fit** (nice-to-have) — the weighted score above, with per-candidate score reasons shown.

## Voice: the hands-free concierge

The agent calls the planner, takes the brief conversationally, reads back ranked options, then calls the venue to confirm the numbers and request a hold. Three sequential legs driven by a `sessions` state machine.

```mermaid
flowchart TD
  trigger["Call me button or scheduled check-in"] --> leg1["Leg 1: POST /api/calls/intake"]
  leg1 --> planner[Planner states location, headcount, date, format]
  planner --> tools["search_spaces + get_venue against Supabase"]
  tools --> readback["Agent reads back top 3 with trust labels"]
  readback --> pick[Planner picks one out loud]
  pick --> session[(sessions row: brief + chosen space)]
  session --> leg2["Leg 2: POST /api/calls/verify"]
  leg2 --> host[Venue host answers]
  host --> ask["Confirm capacity, min spend, date, dietary; request hold and written quote"]
  ask --> extract["POST /api/calls/:id/extract"]
  extract --> claim["phone_transcript claim, trust promoted to verified"]
  claim --> leg3["Leg 3: agent calls planner back and relays"]
  leg3 --> packet["Inquiry packet emailed to planner"]
  leg1 --> dash[Live dashboard, both transcripts]
  leg2 --> dash
```

**Why sequential rather than a conference bridge:** each leg hangs up before the next dials, so the entire three-leg demo can be run from a single phone. The presenter answers as the planner, answers again as the venue host, and answers a third time to hear the relay. No conference bridge to fail on stage, and no second device to coordinate.

**Two distinct agent personas**, sharing the Supabase-backed tools but not the prompts:

- *Intake agent* (leg 1 and 3) — conversational, asks only for what is missing, reads back options with their trust labels out loud ("the Mezzanine at Ungrafted seats 30, and that number is confirmed by two sources").
- *Verification agent* (leg 2) — narrow and scripted. Opens by identifying itself as an AI assistant calling on behalf of a planner and noting the call may be recorded. Asks only about capacity, min spend, date availability, and dietary accommodation, reads back what it heard, requests a hold plus a written quote, thanks, hangs up.

**Scope guardrail:** the brief requires a research and recommendation tool with no live reservation or booking integration. Leg 2 therefore never asserts that a booking is confirmed. It confirms facts and asks for a hold and a written quote, which is exactly the manual process this replaces, and it touches no reservation system. The UI labels the artifact an "inquiry packet," not a reservation.

**Recording disclosure:** California requires all-party consent, so the verification agent's opening line always includes the AI identification and recording notice. Hawaii and New York are one-party states, but the disclosure runs unconditionally.

Function calls (`search_spaces`, `get_venue`, `log_confirmation`, `build_inquiry`, `select_space`) all resolve against our own Supabase data, so the model cannot invent venues or numbers. System prompts forbid stating any figure not returned by a tool call.

## Stack and layout

- `app/` — Next.js App Router, Tailwind. The frontend is yours; this plan owns everything under `app/api/`.
- `lib/trust.ts`, `lib/ranking.ts`, `lib/commute.ts` (ORS matrix plus `commute_cache` plus haversine fallback), `lib/format.ts`, `lib/inquiry.ts`, `lib/scenarios.ts`.
- `supabase/migrations/0001_init.sql` — `venues`, `spaces`, `claims`, `commute_cache`, `sessions`, `calls`, `call_events`, `agent_events`, with Realtime enabled on `sessions`, `call_events`, and `agent_events`.
- HTTP contract for the frontend: `POST /api/search`, `GET /api/venues/[id]`, `POST /api/compare`, `POST /api/inquiry`, `POST /api/geocode`, `GET /api/deepgram/token`, `GET /api/agent/config?persona=intake|verify`, `POST /api/agent/tools/[tool]`, `POST /api/calls/intake`, `POST /api/calls/verify`, `POST /api/calls/relay`, `GET /api/sessions/[id]`, `POST /api/webhooks/retell`, `POST /api/calls/[id]/extract`.

Walking is the default mode and is disclosed in the UI, with a driving toggle, since the brief requires stating which mode was chosen.

## Risks

- **Name-based geocoding** is the main correctness risk, mitigated by bbox validation and the `unresolved` state rather than silently placing a venue at the wrong pin.
- **Retell trial credits** are finite, and the concierge flow burns three calls per run rather than one. Budget the credits, rehearse once, and record the successful run as the submission video.
- **Leg 2 against a real venue** should target Third Rail during open hours (Tue-Thu from 4pm, Fri-Sat from 2pm). For the Expo demo the venue host is played by the presenter, so no real venue is called; keep a replay mode that streams a stored transcript through the same Realtime channel as the on-stage fallback.
- **Speech recognition on venue names** is a live-demo failure mode (Ungrafted, Wolfsbane, Norietta). Add these as keyterm hints to the Deepgram STT config and have `select_space` accept ordinal selection ("the second one") as well as names.
- **Booking-scope perception** is a submission risk, not a technical one. The README and the video narration must both use "inquiry" and "hold request" language, and the UI must never render the word "booked."