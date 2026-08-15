import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { CATALOG } from "../data/catalog";

type Flag = { id: string; rule: string; detail: string };

const flags: Flag[] = [];

for (const space of CATALOG.spaces) {
  if (
    space.seated_capacity != null &&
    space.standing_capacity != null &&
    space.standing_capacity < space.seated_capacity
  ) {
    flags.push({
      id: space.id,
      rule: "standing_lt_seated",
      detail: `standing ${space.standing_capacity} < seated ${space.seated_capacity}`,
    });
  }
  if (space.sq_ft === 1) {
    flags.push({ id: space.id, rule: "garbage_sqft", detail: "sq_ft = 1" });
  }
  if (space.parent_space_id) {
    const parent = CATALOG.spaces.find((s) => s.id === space.parent_space_id);
    if (
      parent &&
      space.seated_capacity != null &&
      parent.seated_capacity != null &&
      space.seated_capacity > parent.seated_capacity
    ) {
      flags.push({
        id: space.id,
        rule: "subroom_gt_parent",
        detail: `${space.seated_capacity} > parent ${parent.seated_capacity}`,
      });
    }
  }
}

for (const venue of CATALOG.venues) {
  const rooms = CATALOG.spaces.filter((s) => s.venue_id === venue.id);
  const buyout = rooms.find((s) => s.privacy === "buyout");
  const largest = rooms
    .filter(
      (s) =>
        s.privacy !== "buyout" &&
        s.privacy !== "outdoor" &&
        s.privacy !== "permit" &&
        s.seated_capacity != null,
    )
    .sort((a, b) => (b.seated_capacity ?? 0) - (a.seated_capacity ?? 0))[0];
  if (
    buyout?.seated_capacity != null &&
    largest?.seated_capacity != null &&
    buyout.seated_capacity < largest.seated_capacity
  ) {
    flags.push({
      id: buyout.id,
      rule: "buyout_lt_largest_room",
      detail: `buyout ${buyout.seated_capacity} < ${largest.name} ${largest.seated_capacity}`,
    });
  }
}

const report = {
  venue_count: CATALOG.venues.length,
  space_count: CATALOG.spaces.length,
  claim_count: CATALOG.claims.length,
  closed_count: CATALOG.venues.filter((v) => v.is_closed).length,
  unresolved_address_count: CATALOG.venues.filter((v) => v.address_trust === "unresolved").length,
  flags,
};

writeFileSync(
  join(process.cwd(), "data", "quality-report.json"),
  JSON.stringify(report, null, 2),
);

console.log(
  `catalog ${report.venue_count} venues / ${report.space_count} spaces / ${report.claim_count} claims`,
);
console.log(`flags ${flags.length}`);
for (const f of flags) console.log(` - ${f.rule} ${f.id}: ${f.detail}`);
