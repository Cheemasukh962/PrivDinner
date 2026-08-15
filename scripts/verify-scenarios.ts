import { runSearch } from "../lib/search";
import type { ScenarioId } from "../lib/types";

const ids: ScenarioId[] = [
  "times-square-50",
  "salesforce-30",
  "waikiki-200",
  "expo-30",
  "expo-200",
];

for (const id of ids) {
  const res = runSearch({ scenario_id: id, q: id.startsWith("expo-30") ? "steak" : undefined });
  console.log(`\n=== ${id} ===`);
  console.log(
    `origin ${res.query.origin_resolved.label} · ${res.query.headcount} ${res.query.format} · ${res.query.max_commute_minutes} min ${res.query.mode}`,
  );
  console.log(`results ${res.results.length} · rejected ${res.rejected.length}`);
  res.results.slice(0, 5).forEach((r, i) => {
    console.log(
      `  ${i + 1}. ${r.venue.name} / ${r.space.name}  score=${r.score.toFixed(3)}  ${r.trust_label}  ${Math.round(r.commute.duration_minutes)}m  seated=${r.capacity.seated} standing=${r.capacity.standing}`,
    );
  });
  const interesting = res.rejected.filter((r) =>
    [
      "closed",
      "eligibility",
      "requires_permit",
      "service_format",
      "outside_commute",
      "address_unresolved",
    ].includes(r.reason),
  );
  for (const row of interesting.slice(0, 8)) {
    console.log(`  reject ${row.venue.name}: ${row.reason} — ${row.detail}`);
  }
}
