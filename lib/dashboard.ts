/** Live dashboard helpers. Realtime is optional; in-memory store works for the demo. */

export const DASHBOARD_TABS = ["overview", "brief", "results", "log"] as const;

export function briefSlots(brief: {
  origin?: { address?: string };
  headcount?: number;
  format?: string;
  max_commute_minutes?: number;
  mode?: string;
  q?: string;
  date?: string;
  planner_email?: string;
}) {
  return {
    where: brief.origin?.address ?? null,
    headcount: brief.headcount ?? null,
    format: brief.format === "reception" ? "Reception / happy hour" : brief.format ? "Seated dinner" : null,
    commute:
      brief.max_commute_minutes != null
        ? `${brief.mode === "drive" ? "Drive" : "Walk"} · ${brief.max_commute_minutes} min`
        : null,
    cuisineVibe: brief.q ?? null,
    date: brief.date ?? null,
    email: brief.planner_email ?? null,
  };
}
