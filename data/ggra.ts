import { capClaim, room, venue } from "./builders";
import type { Claim, Space, Venue } from "@/lib/types";
import type { Catalog } from "@/lib/ranking";
import geocoded from "./ggra-geocoded.json";

type GgraRow = {
  name: string;
  website_url: string | null;
  events_email: string | null;
  events_phone: string | null;
  capacity_raw: string | null;
  rooms: {
    name: string;
    seated: number | null;
    standing: number | null;
    raw: string;
    privacy: "private" | "semi_private" | "buyout" | "outdoor";
  }[];
  lat: number | null;
  lng: number | null;
  address: string | null;
  address_trust: "verified" | "likely" | "unresolved";
};

const HAND_SEEDED = new Set(
  [
    "25 lusk",
    "perbacco",
    "prospect",
    "one market",
    "boulevard restaurant",
    "boulevard",
    "wayfare tavern",
    "epic steak",
    "waterbar",
    "osso steakhouse",
    "mastro's steakhouse",
    "mastro’s steakhouse",
    "gozu",
    "flour + water",
    "the vault garden & steakhouse",
    "piccino",
  ].map((s) => s.toLowerCase()),
);

function slug(name: string) {
  return name
    .toLowerCase()
    .replace(/['’:]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

export function ggraCluster(existingNames: Set<string>): Catalog {
  const rows = (geocoded as { venues: GgraRow[] }).venues ?? [];
  const venues: Venue[] = [];
  const spaces: Space[] = [];
  const claims: Claim[] = [];
  const tags: Record<string, string[]> = {};

  for (const row of rows) {
    const key = row.name.toLowerCase().replace(/['’]/g, "'");
    if (HAND_SEEDED.has(key) || existingNames.has(key)) continue;
    const id = `v-ggra-${slug(row.name)}`;
    venues.push(
      venue({
        id,
        name: row.name,
        address: row.address,
        city: "San Francisco",
        region: "CA",
        lat: row.lat,
        lng: row.lng,
        address_trust: row.address_trust,
        events_email: row.events_email,
        events_phone: row.events_phone,
        website_url: row.website_url,
        notes: row.capacity_raw,
      }),
    );
    tags[id] = ["ggra", "san-francisco"];
    const rooms = row.rooms.length
      ? row.rooms
      : [{ name: "Private dining", seated: null, standing: null, raw: row.capacity_raw ?? "", privacy: "private" as const }];
    rooms.forEach((r, i) => {
      const spaceId = `s-ggra-${slug(row.name)}-${i}`;
      spaces.push(
        room({
          id: spaceId,
          venue_id: id,
          name: r.name || "Private dining",
          privacy: r.privacy,
          seated: r.seated,
          standing: r.standing,
          raw: r.raw,
        }),
      );
      if (r.seated != null) {
        claims.push(
          capClaim({
            id: `c-ggra-${slug(row.name)}-${i}-s`,
            venue_id: id,
            space_id: spaceId,
            kind: "capacity_seated",
            value: r.seated,
            source_name: "ggra",
            source_url: "https://ggra.org/private-dining-guide/",
            trust: "likely",
            raw_text: r.raw,
          }),
        );
      }
      if (r.standing != null) {
        claims.push(
          capClaim({
            id: `c-ggra-${slug(row.name)}-${i}-st`,
            venue_id: id,
            space_id: spaceId,
            kind: "capacity_standing",
            value: r.standing,
            source_name: "ggra",
            source_url: "https://ggra.org/private-dining-guide/",
            trust: "likely",
            raw_text: r.raw,
          }),
        );
      }
    });
  }

  return { venues, spaces, claims, tags };
}

export const GGRA_META = {
  source: (geocoded as { source?: string }).source ?? "https://ggra.org/private-dining-guide/",
  count: (geocoded as { count?: number }).count ?? 0,
  unresolved: (geocoded as { unresolved?: number }).unresolved ?? 0,
};
