# Private Dining Finder

Research-and-recommendation tool for corporate private dining (30–200 people). It does **not** book rooms. Every capacity and price is a **claim with provenance**: `verified`, `likely`, or `unverified / needs a call`.

Built for the Nowadays / YC challenge. Stack: Next.js, Tailwind, optional Supabase.

## Run it

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

- Scenario chips on Home hit `POST /api/search`
- Live dashboard: `/live/demo` (Expo dinner replay — no phone required)
- Venue click-through shows both sides of a conflict and never invents `$$$`

Voice (Deepgram / Retell) is **Phase 3**. A Deepgram key in `.env.local` enables `GET /api/deepgram/token` only. The dashboard works on replay until PSTN is wired. Do not commit `.env.local`.

## What the ranking must prove

| Scenario | Expected top |
|---|---|
| Times Square · 50 seated · 20 min | Bond 45 / Blue Fin / Del Frisco’s / Gallaghers. Dos Caminos ruled out (plated max 30). Sardi’s / Ruth’s Chris / Casa Nonna shown as **closed**. |
| Salesforce Tower · 30 seated · 15 min | FiDi rooms (Perbacco, EPIC, Boulevard…). Dogpatch is outside the walk. |
| Waikiki · 200 reception · 15 min walk | Hilton / Prince / Halekulani. Hale Koa **eligibility-blocked**. Village Green 250 vs 150 is on the Hilton venue page. |
| Expo dinner · 30 · 560 20th St | **Ungrafted Mezzanine**, **Piccino Norietta**, Third Rail flagged needs-a-call. |
| Expo afterparty · 200 · same pin | **Pier 70 / Building 12 / Midway**. Ranking flips. |

```bash
npm run verify
npm run validate
```

## Copy rules

- Inquiry, hold, written quote — never “booked”
- Missing price → “Needs a call”
- Show both numbers when sources disagree
- Walking is the default and is always disclosed

## Layout

- `data/` — researched catalog (NYC, SF / Expo, Waikiki)
- `lib/` — trust, commute, ranking, inquiry
- `app/api/` — contract routes in `CONTRACT.md`
- `app/` — Home, Results, Venue, Live dashboard
- `private-dining-finder/` — earlier Vite mock (stubs, wrong geography). The Next app is the product.

## Trust in one line

The core object is not a venue. It is a claim. Phone confirmation wins. A venue that disagrees with itself can never become `verified` except by a call.
