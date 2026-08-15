# Private Dining Finder(IT TALKS BACK TO YOU)
#**IT WORKS LETS GO TALK TO IT HERE: priv-dinner.vercel.app**


Research-and-recommendation tool for corporate private dining (30–200 people). It finds rooms, ranks them with provenance, and can request a **hold + written quote**. It does **not** book rooms. Never treat a result, voice line, or email as a reservation.

Built for the Nowadays / YC challenge.

**Stack:** Next.js 16, React 19, Tailwind 4, Deepgram Voice Agent (dashboard mic), optional Resend, optional Supabase Realtime. PSTN phone dial (Retell / Telnyx) is still later.

---

## What it does

A planner describes a dinner. Twin (the voice agent) collects a brief, searches the catalog, names a top fit, “calls” the restaurant on the same dashboard (you play the host), then emails a **hold update**.

Three legs, one session:

| Leg | Who is talking | What happens |
|---|---|---|
| **Intake** | You as the planner | Wake word, brief, search, pick a room by name |
| **Verify** | You as the restaurant | Twin names the room and asks capacity, cost per seat, availability |
| **Relay** | You as the planner again | Twin says they accepted and that it will email the details |

Every capacity and price is a **claim** with a trust label: `verified`, `likely`, or `unverified / needs a call`. Missing price is “Needs a call.” Walking is the default commute and is always disclosed.

---

## How it works (backend, data, ranking)

This is not a booking engine. The backend is a research pipeline: pin + headcount + seated/reception + walk cap in, ranked rooms with reasons out. Nothing is ever marked booked.

### Where the rooms come from

Two layers, both in `data/` — search does **not** read restaurant rows from Supabase.

1. **Hand-researched clusters** for the demo pins: Times Square, Salesforce Tower / FiDi, Waikiki, and YC Dogpatch (`venues-nyc.ts`, `venues-sf.ts`, `venues-waikiki.ts`, `venues-expo.ts`). Sources are venue events pages, OpenTable, Tagvenue, and similar. Closed restaurants stay in the catalog on purpose (Sardi’s, etc.) so an aggregator listing cannot quietly bring them back.
2. **Golden Gate Restaurant Association ingest** for broader SF coverage (`data/ggra.ts`, `npm run ingest-ggra`). Hand-seeded names win if both exist.

Conflicts are stored as **two claims**, never averaged. If the venue site says 150 and Cvent says 250, the venue page shows both.

### A claim, not a venue

The unit of truth is a **claim**: a number, a source, a URL, and a retrieved date. Sources are not equal:

| Trusted for that field | Not trusted for that field |
|---|---|
| Venue’s own site, GGRA, OpenTable, Tagvenue, a phone transcript | Cvent “max” (theater, not reception), Vendry “seated” (often theater relabeled), Wikipedia |

- Two trusted sources agree → **verified**
- One good source, no fight → **likely**
- Missing, inferred, or they disagree → **needs a call**

Phone confirmation always wins. A venue that disagrees with itself cannot become verified until a call. Capacity trust and price trust are independent. Unpublished price is “Needs a call,” never a fake `$$$`.

### How ranking works

`POST /api/search` → `lib/search.ts` → `lib/ranking.ts`.

**Hard filters first** (rejected rows keep a reason you can open in the UI):

1. Closed
2. Eligibility restriction (e.g. Hale Koa)
3. Wrong format (standing-only vs seated dinner)
4. Walk/drive over the limit (walk is the default; never assumed drive)
5. Room too small for headcount (seated uses seated cap, reception uses standing)
6. Service-format cap (e.g. Dos Caminos plated max 30)

**Then score the survivors:**

| Weight | Signal |
|---|---|
| 30% | Capacity fit (not too tight, not a warehouse buyout for 30 people) |
| 25% | Evidence trust |
| 20% | Commute (researched walk minutes when we have them; else distance) |
| 15% | Corporate readiness (AV, screen, private entrance, events email/phone) |
| 10% | Price defensibility |

That is why **30 people at 560 20th St** surfaces Ungrafted / Piccino, and **200 at the same pin** flips to Pier 70 / Building 12 / Midway. Same engine, different constraints.

### What sits on top

Next.js API routes for search, venue, compare, and inquiry. Twin is dashboard voice (Deepgram), not a phone call: Intake → Verify → Relay, then a hold email (Resend). Supabase stores live **session** rows for the dashboard. The restaurant catalog stays in the repo so ranking is deterministic for the demo.

---

## Run it

```bash
cp .env.example .env.local
# fill DEEPGRAM_API_KEY (required for Talk)
# fill RESEND_API_KEY + RESEND_FROM (optional, for hold emails)
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Do not commit `.env.local`. Keys in that file stay on your machine.

| Variable | Required | Purpose |
|---|---|---|
| `DEEPGRAM_API_KEY` | For Talk | Server-side Voice Agent. The browser cannot mint Deepgram tokens. |
| `RESEND_API_KEY` | For email | Sends hold updates / shortlists. Without it, the UI falls back to `mailto:`. |
| `RESEND_FROM` | With Resend | Use `onboarding@resend.dev` until you verify a domain. |
| `ORS_API_KEY` | Optional | OpenRouteService walk/drive times. Haversine fallback if missing. |
| `GOOGLE_MAPS_API_KEY` | Optional | Server geocode for typed origins. Scenario chips have pins already. |
| `NEXT_PUBLIC_SUPABASE_*` / `SUPABASE_SERVICE_ROLE_KEY` | Optional | Live dashboard Realtime instead of file polling. See `SUPABASE.md`. |

---

## Voice demo (dashboard, not a phone)

1. Home → **Talk on the dashboard**. You land on `/live/[session]`.
2. Confirm the email field is the inbox that can actually receive Resend test mail (see [Email](#email-resend) below).
3. Tap **Talk**. Allow the mic.
4. Say **yo Twin** (also accepts “hey Twin” / “yo Nowda”). Twin stays silent until the wake word.
5. Give the brief (headcount, area, walk time, seated vs reception).
6. Twin names **only the first restaurant**, then asks if you want the other names.
7. Say a venue **name**. Twin says it will call them and switches to **Verify**.
8. As the host, answer the capacity / cost / availability question with **yes**. Twin says only **Thank you.**
9. **Relay** comes back: they accepted, and it will email you the details.

**Home** returns to the start page. **Reset** hangs up, clears the transcript / shortlist / pick, and leaves the same session ready for another take. Both buttons sit in the live header and on the voice dock.

Type into the dock if the mic is quiet. Intake / Verify / Relay pills show the current leg; they lock while the mic is live.

This is **dashboard audio**. Twin is not dialing a restaurant phone.

### Talk tracks

Wake with **yo Twin**, then:

**Times Square (required)**  
“50 people near Times Square, under 20 minutes, seated.”  
Top fit: **Bond 45**. Others: Del Frisco's Double Eagle, Blue Fin, Gallaghers Steakhouse, Le Bernardin.  
Say **Bond 45** → verify **yes**.

**Salesforce Tower (required)**  
“30 people near Salesforce Tower, 415 Mission, under 15 minutes.”  
Top fit: **Perbacco**. Others: EPIC Steak, The Wild, Boulevard, Prospect.

**Waikiki (required)**  
“200 people, reception, near Hilton Hawaiian Village, under 15 minute walk.”  
Top fit: **Hilton Hawaiian Village**. Others: Prince Waikiki, Halekulani, Sheraton Waikiki, Outrigger Reef.

**SF afterparty (extra)**  
Home chip: **SF afterparty · 200 · 15 min walk**.  
“200 people, afterparty, reception, near Dogpatch, 15 minute walk.”  
Top fit: **Historic Pier 70 Event Space**. Others: Building 12 at Pier 70, The Midway, Third Rail, Wolfsbane.

Silent search (no voice): Home scenario chips → `POST /api/search` → `/results`. Venue pages show both sides of a conflict and never invent `$$$`. Replay without a mic: `/live/demo`.

---

## Email (Resend)

Hold email fires after Verify when the host says yes (`complete_verify` → `send_hold_email`). You can also email a shortlist from the Results tab.

**Free-tier Resend only delivers to the account owner** until you verify a domain. This project’s test key is allowed to send to `cheemasukh967@gmail.com`. Sends to `cheemasukh962@gmail.com` return **403** (`You can only send testing emails to your own email address`). Twin’s default inbox is therefore **967**. Check that inbox **and spam**.

If send fails, the live **Log** tab shows `Hold email failed for …` plus the Resend error. Success looks like `Hold update emailed to …`. Copy never claims the room is booked.

To send to other addresses: verify a domain in Resend, set `RESEND_FROM` to that domain, then change `PLANNER_EMAIL` in `lib/planner-email.ts`.

---

## Ranking the product must prove

Same engine as [How ranking works](#how-ranking-works). `npm run verify` checks these tops; `npm run validate` flags catalog quality (conflicts, implausible capacities).

| Scenario | Expected top |
|---|---|
| Times Square · 50 seated · 20 min | Bond 45 / Blue Fin / Del Frisco’s / Gallaghers. Dos Caminos ruled out (plated max 30). Sardi’s / Ruth’s Chris / Casa Nonna shown as **closed**. |
| Salesforce Tower · 30 seated · 15 min | FiDi rooms (Perbacco, EPIC, Boulevard…). Dogpatch is outside the walk. |
| Waikiki · 200 reception · 15 min walk | Hilton / Prince / Halekulani. Hale Koa **eligibility-blocked**. Village Green 250 vs 150 is on the Hilton venue page. |
| Expo dinner · 30 · 560 20th St | **Ungrafted Mezzanine**, **Piccino Norietta**, Third Rail flagged needs-a-call. |
| Expo afterparty · 200 · same pin | **Pier 70 / Building 12 / Midway**. Ranking flips. |

```bash
npm run verify     # scenario ranking checks
npm run validate   # catalog quality (conflicts, implausible capacities)
```

---

## Copy rules

- Inquiry, hold, written quote — never “booked”
- Missing price → “Needs a call”
- Show both numbers when sources disagree
- Walking is the default and is always disclosed
- Phone confirmation wins. A venue that disagrees with itself can never become `verified` except by a call

The core object is not a venue. It is a **claim**.

---

## Layout

| Path | What |
|---|---|
| `app/` | Home, results, venue, compare, live dashboard, API routes |
| `app/live/[sessionId]` | Voice dashboard: transcript, Talk, Home / Reset, brief / results / log |
| `components/voice-dock.tsx` | Mic → server PCM → Deepgram; SSE playback |
| `lib/voice-agent.ts` | Twin prompts, wake word, tools |
| `lib/voice-proxy.ts` | Server Voice Agent session (API key never hits the browser) |
| `lib/agent-tools.ts` | `search_spaces`, `select_space`, `complete_verify`, `send_hold_email` |
| `lib/spoken.ts` | Short spoken search recap (first name only) |
| `lib/email.ts` | Resend send + mailto fallback |
| `lib/planner-email.ts` | Default hold-update inbox |
| `data/` | Researched catalog (NYC, SF / Expo, Waikiki) plus GGRA ingest |
| `lib/trust.ts` `commute.ts` `ranking.ts` `inquiry.ts` `scenarios.ts` | Ranking contract |
| `app/api/` | HTTP contract in `CONTRACT.md` |
| `.data/sessions.json` | File-backed sessions (gitignored) |
| `private-dining-finder/` | Earlier Vite mock. Not the running product. |

Maps use OpenStreetMap. Compare is `/compare` (2–4 rooms). GGRA ingest: `npm run ingest-ggra` → `data/ggra-geocoded.json`.

Useful APIs while demoing:

- `POST /api/calls/intake` — start a live dashboard session
- `POST /api/search` — ranked shortlist
- `POST /api/notify/email` — send a hold / shortlist copy
- `POST /api/sessions/:id/reset` — wipe transcript and pick, keep the session id
- `POST /api/voice/{connect,audio,stream,text,disconnect}` — Deepgram proxy

---

## Trust in one line

The core object is not a venue. It is a claim. Phone confirmation wins. A venue that disagrees with itself can never become `verified` except by a call.
