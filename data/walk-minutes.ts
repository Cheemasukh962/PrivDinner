/**
 * Researched pedestrian times, scoped to the pin they were measured from.
 * Applied only when the search origin is within ~600m of that pin.
 */
export type WalkTable = {
  origin: { lat: number; lng: number; label: string };
  minutes: Record<string, number>;
};

export const WALK_TABLES: WalkTable[] = [
  {
    origin: { lat: 37.76055, lng: -122.3879, label: "560 20th St" },
    minutes: {
      "v-third-rail": 2,
      "v-pier-70": 1,
      "v-building-12": 3,
      "v-piccino": 7,
      "v-ungrafted": 8,
      "v-wolfsbane": 8,
      "v-midway": 15,
      "v-harmonic": 16,
      "v-miller-lux": 20,
    },
  },
  {
    origin: { lat: 21.28304, lng: -157.83706, label: "2005 Kalia Rd" },
    minutes: {
      "v-hilton-hv": 1,
      "v-hale-koa": 5.8,
      "v-prince-waikiki": 7.7,
      "v-halekulani": 11.9,
      "v-outrigger-reef": 11.9,
      "v-sheraton-waikiki": 13.2,
      "v-rumfire": 13.2,
      "v-hawaii-convention": 14,
      "v-duke-beach": 8,
      "v-derussy-beach": 6,
      "v-royal-hawaiian": 17.3,
      "v-sky-waikiki": 17.2,
      "v-outrigger-waikiki": 18.9,
      "v-dukes": 18.9,
      "v-moana": 20.4,
      "v-tikis": 28.4,
    },
  },
];

export function walkMinutesFor(
  origin: { lat: number; lng: number },
  venueId: string,
): number | undefined {
  for (const table of WALK_TABLES) {
    const dlat = (origin.lat - table.origin.lat) * 111_000;
    const dlng =
      (origin.lng - table.origin.lng) * 111_000 * Math.cos((origin.lat * Math.PI) / 180);
    const meters = Math.hypot(dlat, dlng);
    if (meters < 600) return table.minutes[venueId];
  }
  return undefined;
}
