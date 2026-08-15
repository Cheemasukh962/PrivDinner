# Supabase setup (optional)

You can skip this. Search, ranking, GGRA, compare, maps, and `/live/demo` already work from the TypeScript catalog plus `.data/sessions.json`.

Add a project only if you want the live dashboard to update over Realtime instead of polling.

Do **not** put `DEEPGRAM_API_KEY` or Retell keys in Supabase.

---

## 1. Create a project

1. Open [https://supabase.com/dashboard](https://supabase.com/dashboard) and sign in.
2. **New project**.
3. Pick an org, name it something like `private-dining-finder`.
4. Set a database password and save it somewhere. You will not need it in `.env.local`.
5. Region: closest to you is fine (for example `West US`).
6. Wait until the project says **Ready** (about a minute).

Free tier is enough.

---

## 2. Run the schema

1. Left sidebar → **SQL Editor** → **New query**.
2. Open `supabase/migrations/0001_init.sql` in this repo, copy the whole file, paste, **Run**.
3. You should see success, not an error. That creates the tables, enums, RLS policies, and adds Realtime on `sessions`, `call_events`, and `agent_events`.
4. **New query** again. Paste `supabase/seed.sql`, **Run**. This only fills `source_reliability`. It does **not** load venues. Venues stay in `data/`.

If you run `0001_init.sql` a second time it will fail with “type already exists”. That means it already applied. Do not re-run it.

---

## 3. Confirm Realtime is on

1. Left sidebar → **Database** → **Publications** (sometimes under **Realtime**).
2. Open `supabase_realtime`.
3. These three tables should be listed:
   - `sessions`
   - `call_events`
   - `agent_events`

The migration already adds them. If a table is missing, add it there and save.

---

## 4. Copy the three keys

1. Left sidebar → **Project Settings** (gear) → **API**.
2. Copy these into `.env.local` at the repo root (create the file from `.env.example` if needed):

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

| Env var | Where it is in the dashboard | Who sees it |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL | Browser (safe) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `anon` / `public` key | Browser (safe; RLS is on) |
| `SUPABASE_SERVICE_ROLE_KEY` | `service_role` key | Server only. Never commit it. |

If the dashboard shows newer “publishable” / “secret” keys, use publishable for the anon var and the secret `service_role` for the service var.

Leave `ORS_API_KEY`, `DEEPGRAM_API_KEY`, and Retell keys as they are. Those are not Supabase.

---

## 5. Restart the app

```bash
# stop the current npm run dev, then:
npm run dev
```

Open the live page. The footer should say **Realtime on** instead of “File-backed session”.

---

## 6. How to know it worked

1. Home → **Call me instead** (that creates a new UUID session). `/live/demo` stays file-only on purpose.
2. In Supabase: **Table Editor** → `sessions` → you should see a new row.
3. `agent_events` should get rows as the replay/search runs.
4. The live page still works if you refresh. File persist in `.data/sessions.json` is the backup either way.

---

## What you should not do

- Do not import the TypeScript catalog into `venues` / `spaces`. Those tables use UUIDs; our venue IDs are slugs like `v-ungrafted`. Search does not read Supabase for venues.
- Do not write slug IDs into `sessions.chosen_space_id` (it is a UUID foreign key). The app stores the chosen room on `brief` instead.
- Do not disable RLS. The anon key is public; service role bypasses RLS for writes.
- Do not commit `.env.local`.
