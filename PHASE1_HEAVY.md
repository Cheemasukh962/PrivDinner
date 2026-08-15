# Phase 1 heavy — paste this to the other agent

You are the **heavy agent**. Read `CONTRACT.md` and `supabase/migrations/0001_init.sql` first. Do not change those files or `lib/types.ts`. If you need a new column, stop.

## Your files only

- `data/` (parsed JSON dumps, quality-report.json)
- `scripts/` (ingest + validate)
- `supabase/seed.sql`

Do not touch `lib/trust.ts`, `lib/ranking.ts`, or any `app/api/` route.

## Do this

1. Parse the GGRA private dining guide into venues / spaces / claims. Guide has **no street addresses** — geocode by name via ORS Pelias with SF bbox (lon -122.55 to -122.35, lat 37.70 to 37.84). Nominatim fallback, 1 req/sec, real User-Agent. Ambiguous names (`Flores`, `Copra`, `Wilder`) get `address_trust = 'unresolved'` and stay in the DB.

2. Hand-seed the Expo cluster around **560 20th St, San Francisco, CA 94107**: Third Rail (no published capacity), Pier 70 555 20th, Building 12, Piccino (verified), Ungrafted (100 vs 118 conflict), Wolfsbane (needs a call), The Midway, Harmonic (Chase Center 2.5h blackout as a `constraint` claim), Miller & Lux (outside 15 min walk).

3. Seed NYC Times Square (50 seated) and Waikiki (200 reception) from the research already in the plan / prior chat: per-room seated vs standing, min spends, emails, phones, menu URLs, dietary notes, source URLs.

4. Seed `source_reliability` exactly as specified in `CONTRACT.md`.

5. Validation script: standing < seated, sub-room > parent, buyout < largest room, sq_ft=1 garbage. Emit `data/quality-report.json`. Closed venues stay in the DB with `is_closed = true`.

6. Must-include conflicts and rejects are listed at the bottom of `CONTRACT.md`. Do not smooth conflicts into one number — insert **two claims**.

Keep `raw_text` on every parsed capacity string.
