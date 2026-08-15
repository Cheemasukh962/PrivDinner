import type { ScenarioId, SearchRequest } from "./types";

export const SCENARIOS: Record<
  ScenarioId,
  SearchRequest & { label: string; blurb: string }
> = {
  "times-square-50": {
    label: "Times Square · 50",
    blurb: "50 seated, 20 min walk from 1560 Broadway",
    origin: {
      address: "1560 Broadway, New York, NY 10036",
      lat: 40.758,
      lng: -73.9855,
    },
    headcount: 50,
    format: "seated",
    max_commute_minutes: 20,
    mode: "walk",
    scenario_id: "times-square-50",
  },
  "salesforce-30": {
    label: "Salesforce Tower · 30",
    blurb: "30 seated, 15 min walk from 415 Mission St",
    origin: {
      address: "415 Mission St, San Francisco, CA 94105",
      lat: 37.7897,
      lng: -122.3969,
    },
    headcount: 30,
    format: "seated",
    max_commute_minutes: 15,
    mode: "walk",
    scenario_id: "salesforce-30",
  },
  "waikiki-200": {
    label: "Waikiki · 200 reception",
    blurb: "200 standing, 15 min walk from Hilton Hawaiian Village",
    origin: {
      address: "2005 Kalia Rd, Honolulu, HI 96815",
      lat: 21.28304,
      lng: -157.83706,
    },
    headcount: 200,
    format: "reception",
    max_commute_minutes: 15,
    mode: "walk",
    scenario_id: "waikiki-200",
  },
  "expo-30": {
    label: "Expo dinner · 30",
    blurb: "30 seated, 15 min walk from YC Dogpatch HQ",
    origin: {
      address: "560 20th St, San Francisco, CA 94107",
      lat: 37.76055,
      lng: -122.3879,
    },
    headcount: 30,
    format: "seated",
    max_commute_minutes: 15,
    mode: "walk",
    scenario_id: "expo-30",
  },
  "expo-200": {
    label: "Expo afterparty · 200",
    blurb: "200 reception, 15 min walk from YC Dogpatch HQ",
    origin: {
      address: "560 20th St, San Francisco, CA 94107",
      lat: 37.76055,
      lng: -122.3879,
    },
    headcount: 200,
    format: "reception",
    max_commute_minutes: 15,
    mode: "walk",
    scenario_id: "expo-200",
  },
};

export function resolveRequest(input: Partial<SearchRequest>): SearchRequest {
  if (input.scenario_id && SCENARIOS[input.scenario_id]) {
    const preset = SCENARIOS[input.scenario_id];
    return {
      ...preset,
      ...input,
      origin: { ...preset.origin, ...input.origin },
      scenario_id: input.scenario_id,
      mode: input.mode ?? preset.mode,
      format: input.format ?? preset.format,
      headcount: input.headcount ?? preset.headcount,
      max_commute_minutes: input.max_commute_minutes ?? preset.max_commute_minutes,
    };
  }
  return {
    origin: input.origin ?? {},
    headcount: input.headcount ?? 30,
    format: input.format ?? "seated",
    max_commute_minutes: input.max_commute_minutes ?? 15,
    mode: input.mode ?? "walk",
    date: input.date,
    dietary: input.dietary,
    q: input.q,
    scenario_id: input.scenario_id,
  };
}
