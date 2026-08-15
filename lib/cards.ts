import { formatMinutes, formatPrice, rejectLabel, trustLabel } from "@/lib/format";
import type { RankedCandidate, RejectedCandidate, TrustLevel } from "@/lib/types";

export type ResultCardModel = {
  rank: number;
  venueId: string;
  spaceId: string;
  venueName: string;
  place: string;
  address: string | null;
  commuteChip: string;
  trustLevel: TrustLevel;
  trustCopy: string;
  fitLine: string;
  priceChip: string;
  contact: string | null;
  selectedOnCall: boolean;
};

export function toCard(
  candidate: RankedCandidate,
  rank: number,
  chosenSpaceId?: string | null,
): ResultCardModel {
  const place =
    candidate.venue.neighborhood ??
    candidate.venue.address?.split(",")[0] ??
    candidate.venue.city ??
    "";
  const conflict = candidate.capacity.conflicting_values;
  const fitLine = candidate.capacity.self_contradicted
    ? `${candidate.space.name} · venue disagrees with itself`
    : candidate.capacity.seated == null && candidate.capacity.standing == null
      ? `${candidate.space.name} · capacity unpublished · needs a call`
      : conflict && conflict.length > 1
        ? `${candidate.space.name} · ${conflict.map((c) => c.value).join(" / ")} ${candidate.capacity.layout_used}`
        : `${candidate.space.name} ${
            candidate.capacity.layout_used === "standing" ? "holds" : "seats"
          } ${
            candidate.capacity.layout_used === "standing"
              ? candidate.capacity.standing
              : candidate.capacity.seated
          } · ${
            candidate.capacity.trust === "verified"
              ? "two sources agree"
              : candidate.capacity.trust === "likely"
                ? "one trusted source"
                : "needs a call"
          }`;

  return {
    rank,
    venueId: candidate.venue.id,
    spaceId: candidate.space.id,
    venueName: candidate.venue.name,
    place,
    address: candidate.venue.address,
    commuteChip: formatMinutes(candidate.commute.duration_minutes, candidate.commute.mode),
    trustLevel: candidate.trust_label,
    trustCopy: trustLabel(candidate.trust_label, candidate.capacity.self_contradicted),
    fitLine,
    priceChip: formatPrice(candidate.price.amount, candidate.price.currency),
    contact: candidate.venue.events_phone ?? candidate.venue.events_email,
    selectedOnCall: chosenSpaceId === candidate.space.id,
  };
}

export function toRejectedRow(row: RejectedCandidate) {
  return {
    id: row.venue.id,
    name: row.venue.name,
    reason: rejectLabel(row.reason),
    detail: row.detail,
  };
}
