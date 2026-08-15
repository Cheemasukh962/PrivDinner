import type { Catalog } from "@/lib/ranking";
import { expoCluster } from "./venues-expo";
import { nycCluster } from "./venues-nyc";
import { sfCluster } from "./venues-sf";
import { waikikiCluster } from "./venues-waikiki";

const clusters = [expoCluster, sfCluster, nycCluster, waikikiCluster];

export const CATALOG: Catalog = {
  venues: clusters.flatMap((c) => c.venues),
  spaces: clusters.flatMap((c) => c.spaces),
  claims: clusters.flatMap((c) => c.claims),
  tags: {
    "v-ungrafted": ["wine", "dogpatch"],
    "v-piccino": ["italian", "dogpatch"],
    "v-third-rail": ["bar", "dogpatch"],
    "v-wolfsbane": ["tasting", "meat", "steak"],
    "v-miller-lux": ["steak"],
    "v-epic": ["steak"],
    "v-osso": ["steak"],
    "v-mastros": ["steak"],
    "v-gallaghers": ["steak"],
    "v-delfriscos": ["steak"],
    "v-cp-steak": ["steak"],
    "v-wayfare": ["american", "steak"],
    "v-blue-fin": ["seafood"],
    "v-dos-caminos": ["mexican"],
    "v-carmines": ["italian"],
    "v-25-lusk": ["american"],
    "v-perbacco": ["italian"],
    "v-boulevard": ["american"],
    "v-hilton-hv": ["resort", "waikiki"],
    "v-prince-waikiki": ["resort", "waikiki"],
    "v-halekulani": ["resort", "waikiki"],
  },
};

export function getVenue(id: string) {
  return CATALOG.venues.find((v) => v.id === id) ?? null;
}

export function getSpace(id: string) {
  return CATALOG.spaces.find((s) => s.id === id) ?? null;
}

export function claimsForVenue(venueId: string) {
  return CATALOG.claims.filter((c) => c.venue_id === venueId);
}

export function spacesForVenue(venueId: string) {
  return CATALOG.spaces.filter((s) => s.venue_id === venueId);
}
