# Design — Tahoe glass

Light-mode visual pass over the existing Next.js app. No API, ranking, or copy-contract changes.

## Tokens (`app/globals.css`)

Color lives in the **environment**, not in chrome.

| Token | Role |
|---|---|
| Sky / granite / pine wash | Fixed page background (Lake Tahoe afternoon) |
| `--accent` `#0071E3` | One action color (Find rooms, selected, live “Now”) |
| `--trust-verified` / `--trust-likely` / `--trust-call` | Semantic pills — words always shown |
| `--glass` / `--glass-strong` / `--glass-inset` | Translucent panels + inner wells |
| `--hairline` | 1px borders |
| Geist | Kept (SF-adjacent). System SF stack as fallback |

Surfaces use `backdrop-filter` blur + a top-edge specular wash. `prefers-reduced-transparency` falls back to solid white; `prefers-reduced-motion` kills the live ping.

Shared chrome: `components/app-shell.tsx`, `components/glass-panel.tsx`.

## Three mechanics

Intake → Verify → Relay. `components/agent-process.tsx` maps `session.status`:

- `created` / `intake` / `searching` / `awaiting_pick` → **Intake**
- `verify` → **Verify**
- `relay` → **Relay**
- `complete` → all three done

Variants: **strip** on Home (visible before a call), **rail** in the live header (current leg always obvious), **cards** on Agent overview.

## Agent overview tab

Live dashboard `/live/[sessionId]` research pane, first tab, left of Brief / Results / Log.

Default selection is unchanged: Brief until a search exists, then Results. Overview is one click. It shows current activity, the three-leg cards, chosen-room trust, and the last tool events. Transcript stays on the left (40vh stacked on small screens).

`/live/demo` is awaiting a pick after Expo intake — Intake is current, rooms are ranked, no room selected yet.

## Tried vs shipped

- **Tried, dropped:** photographic wallpaper (fights the data), dark-first (brief is light), purple “AI” gradients, skeuomorphic Aqua.
- **Shipped:** CSS-only Liquid Glass, one Apple-blue accent, tinted scenario pills, glass windows on a luminous wash, process rail as the product mark.

Inquiry / hold language only. Never “booked”.
