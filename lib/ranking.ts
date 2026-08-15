import { estimateCommute, haversineMeters } from "./commute";
import { modeDisclosed } from "./format";
import { resolveCapacity, resolvePrice, trustScore } from "./trust";
import type {
  Claim,
  RankedCandidate,
  RejectedCandidate,
  SearchRequest,
  SearchResponse,
  Space,
  Venue,
} from "./types";

export type Catalog = {
  venues: Venue[];
  spaces: Space[];
  claims: Claim[];
  tags: Record<string, string[]>;
};

function capacityFor(space: Space, format: SearchRequest["format"]): number | null {
  return format === "reception" ? space.standing_capacity : space.seated_capacity;
}

function capacityFit(headcount: number, cap: number): number {
  if (cap < headcount) return 0;
  const excess = (cap - headcount) / headcount;
  if (excess === 0) return 1;
  if (excess <= 0.25) return 0.95;
  if (excess <= 0.5) return 0.85;
  if (excess <= 1) return 0.7;
  if (excess <= 2.5) return 0.55;
  if (excess <= 6) return 0.4;
  if (excess <= 15) return 0.28;
  return 0.12;
}

export type RankOptions = {
  walkMinutesFor?: (venueId: string) => number | undefined;
};

const METRO_METERS = 40_000;

export function rankSearch(
  req: SearchRequest,
  catalog: Catalog,
  origin: { lat: number; lng: number; label: string },
  opts: RankOptions = {},
): SearchResponse {
  const results: RankedCandidate[] = [];
  const rejected: RejectedCandidate[] = [];
  let unresolved = 0;
  let flagged = 0;
  let closedWarnings = 0;

  const q = req.q?.toLowerCase().trim();
  const originInSf =
    origin.lng >= -122.55 &&
    origin.lng <= -122.35 &&
    origin.lat >= 37.7 &&
    origin.lat <= 37.84;

  for (const venue of catalog.venues) {
    if (venue.address_trust === "unresolved" || venue.lat == null || venue.lng == null) {
      if (originInSf) {
        unresolved += 1;
        rejected.push({
          venue,
          space: null,
          reason: "address_unresolved",
          detail: "Address could not be geocoded with enough confidence.",
        });
      }
      continue;
    }

    const straight = haversineMeters(origin, { lat: venue.lat, lng: venue.lng });
    if (straight > METRO_METERS) {
      continue;
    }

    const rooms = catalog.spaces.filter((s) => s.venue_id === venue.id);
    const venueClaims = catalog.claims.filter((c) => c.venue_id === venue.id);

    if (venue.is_closed) {
      closedWarnings += 1;
      rejected.push({
        venue,
        space: rooms[0] ?? null,
        reason: "closed",
        detail: venue.reopening_expected
          ? `Closed as of ${venue.closure_verified_at}. ${venue.reopening_expected}`
          : `Closed as of ${venue.closure_verified_at ?? "unknown"}. Aggregators may still list it.`,
      });
      continue;
    }

    if (venue.eligibility_restriction) {
      rejected.push({
        venue,
        space: rooms[0] ?? null,
        reason: "eligibility",
        detail: venue.eligibility_restriction,
      });
      continue;
    }

    if (venue.requires_permit && req.format === "reception") {
      rejected.push({
        venue,
        space: rooms[0] ?? null,
        reason: "requires_permit",
        detail:
          venue.notes ??
          "Permit venue. Alcohol/food restrictions make this a poor happy-hour fit.",
      });
      continue;
    }

    const commute = estimateCommute(origin, { lat: venue.lat, lng: venue.lng }, req.mode);
    const researched = req.mode === "walk" ? opts.walkMinutesFor?.(venue.id) : undefined;
    if (researched != null) {
      commute.duration_minutes = researched;
      commute.source = "cache";
    }
    if (commute.duration_minutes > req.max_commute_minutes) {
      rejected.push({
        venue,
        space: rooms[0] ?? null,
        reason: "outside_commute",
        detail: `${Math.round(commute.duration_minutes)} min ${req.mode} exceeds ${req.max_commute_minutes} min.`,
      });
      continue;
    }

    let best: RankedCandidate | null = null;

    for (const space of rooms) {
      const cap = capacityFor(space, req.format);
      const unpublished =
        space.seated_capacity == null && space.standing_capacity == null;

      if (cap == null && !unpublished) {
        if (req.format === "seated" && space.standing_capacity && !space.seated_capacity) {
          rejected.push({
            venue,
            space,
            reason: "wrong_format",
            detail: "Standing/reception only. No published seated capacity.",
          });
          continue;
        }
        if (req.format === "reception" && space.seated_capacity && !space.standing_capacity) {
          rejected.push({
            venue,
            space,
            reason: "wrong_format",
            detail: "Seated-only. No published reception capacity.",
          });
          continue;
        }
      }

      if (cap == null && !unpublished) {
        rejected.push({
          venue,
          space,
          reason: "too_small",
          detail: "Capacity unpublished — needs a call, cannot rank as a fit.",
        });
        continue;
      }

      if (cap != null && cap < req.headcount) {
        rejected.push({
          venue,
          space,
          reason: "too_small",
          detail: `${req.format === "reception" ? "Standing" : "Seated"} ${cap} < ${req.headcount}.`,
        });
        continue;
      }

      if (
        req.format === "seated" &&
        space.service_format_limits.plated != null &&
        space.service_format_limits.plated < req.headcount
      ) {
        rejected.push({
          venue,
          space,
          reason: "service_format",
          detail: `Plated service capped at ${space.service_format_limits.plated}.`,
        });
        continue;
      }

      if (
        req.format === "seated" &&
        space.privacy === "buyout" &&
        cap != null &&
        cap > req.headcount * 6
      ) {
        rejected.push({
          venue,
          space,
          reason: "buyout_only_too_large",
          detail: `Buyout of ${cap} is oversized for ${req.headcount}.`,
        });
        continue;
      }

      const capacity = resolveCapacity(space, venueClaims, req.format);
      if (unpublished) {
        capacity.trust = "unverified";
        capacity.self_contradicted = false;
      }
      if (capacity.self_contradicted || (capacity.conflicting_values?.length ?? 0) > 1) {
        flagged += 1;
      }
      const price = resolvePrice(venueClaims, space.id, venue.id);
      const fit = unpublished
        ? req.headcount >= 80
          ? 0.2
          : 0.55
        : capacityFit(req.headcount, cap as number);
      const evidence = trustScore(capacity.trust, capacity.self_contradicted);
      const commuteScore = Math.max(
        0,
        0.15 + 0.85 * (1 - commute.duration_minutes / req.max_commute_minutes),
      );
      const corporate = [
        space.has_av,
        space.has_presentation_screen,
        space.has_private_entrance,
        Boolean(venue.events_email),
        Boolean(venue.events_phone),
      ].filter(Boolean).length / 5;
      const priceScore = price.needs_a_call ? 0.3 : price.trust === "likely" ? 0.8 : 0.6;
      const tags = catalog.tags[venue.id] ?? [];
      const cuisineBoost = q && tags.some((t) => t.includes(q) || q.includes(t)) ? 0.08 : 0;

      const score =
        fit * 0.3 +
        evidence * 0.25 +
        commuteScore * 0.2 +
        corporate * 0.15 +
        priceScore * 0.1 +
        cuisineBoost;

      const score_reasons = [
        unpublished
          ? `${space.name} has no published capacity — needs a call`
          : `${space.name} holds ${cap} ${req.format === "reception" ? "standing" : "seated"} for ${req.headcount}`,
        capacity.self_contradicted
          ? "Venue disagrees with itself on capacity"
          : capacity.trust === "verified"
            ? "Capacity confirmed by two trusted sources"
            : unpublished
              ? "Capacity unpublished"
              : `Capacity ${capacity.trust}`,
        `${Math.round(commute.duration_minutes)} min ${req.mode}`,
        price.needs_a_call ? "Price needs a call" : `Price published (${price.kind})`,
      ];

      const candidate: RankedCandidate = {
        venue,
        space,
        rooms,
        commute,
        score,
        score_reasons,
        capacity,
        price,
        trust_label: capacity.trust,
      };

      if (!best || candidate.score > best.score) best = candidate;
    }

    if (best) results.push(best);
  }

  results.sort((a, b) => b.score - a.score);

  return {
    query: {
      ...req,
      origin_resolved: origin,
      mode_disclosed: modeDisclosed(req.mode),
    },
    results,
    rejected,
    coverage: {
      unresolved_address_count: unresolved,
      flagged_claim_count: flagged,
      closed_shown_as_warning: closedWarnings,
    },
  };
}
