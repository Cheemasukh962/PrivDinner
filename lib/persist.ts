import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), ".data");
const file = join(dir, "sessions.json");

export function loadPersistedSessions(): unknown[] {
  try {
    if (!existsSync(file)) return [];
    return JSON.parse(readFileSync(file, "utf8")) as unknown[];
  } catch {
    return [];
  }
}

export function savePersistedSessions(sessions: unknown[]) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(sessions, null, 2));
}

export function supabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}
