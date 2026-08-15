import { formatMinutes } from "@/lib/format";
import type { RankedCandidate, SearchResponse } from "@/lib/types";

const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth"];

function shortAddress(address: string | null) {
  if (!address) return null;
  return address.split(",").slice(0, 2).join(",").trim();
}

function speakPrice(r: RankedCandidate) {
  if (r.price.amount == null) return "price still needs a call";
  if (r.price.per_person) return `about ${r.price.amount} dollars a person`;
  if (r.price.kind === "min_spend") return `a food and beverage minimum around ${r.price.amount} dollars`;
  return `a price signal around ${r.price.amount} dollars`;
}

function speakTrust(r: RankedCandidate) {
  if (r.capacity.self_contradicted) return "the venue disagrees with itself, so that needs a call";
  if (r.trust_label === "verified") return "that capacity is verified — two sources agree";
  if (r.trust_label === "likely") return "that's likely, from one trusted source";
  return "I'd treat the numbers as needs a call";
}

function speakCapacity(r: RankedCandidate) {
  const seated = r.capacity.seated != null ? `seats ${r.capacity.seated}` : null;
  const standing = r.capacity.standing != null ? `holds ${r.capacity.standing} standing` : null;
  const bits = [seated, standing].filter(Boolean);
  if (!bits.length) return "capacity is unpublished";
  return bits.join(", and ");
}

export function speakCandidate(r: RankedCandidate, rank: number) {
  const ordinal = ORDINALS[rank - 1] ?? `Number ${rank}`;
  const where = shortAddress(r.venue.address);
  const place = where ? ` They're at ${where}.` : r.venue.neighborhood ? ` That's in ${r.venue.neighborhood}.` : "";
  const diet = r.venue.dietary_notes ? ` Dietary note: ${r.venue.dietary_notes}.` : "";
  const contact = r.venue.events_phone
    ? ` Events phone is ${r.venue.events_phone}.`
    : r.venue.events_email
      ? ` Events email is on file.`
      : "";
  const room = /^the /i.test(r.space.name) ? r.space.name : `the ${r.space.name}`;
  return `${ordinal} is ${r.venue.name}. ${room} ${speakCapacity(r)}. About a ${formatMinutes(r.commute.duration_minutes, r.commute.mode)}.${place} ${speakPrice(r)}, and ${speakTrust(r)}.${diet}${contact}`;
}

export function speakShortlist(result: SearchResponse, limit = 5) {
  const rows = result.results.slice(0, limit);
  if (!rows.length) {
    return "I ran the search and nothing cleared the commute and headcount cut. Want me to widen the walk or drop the guest count?";
  }
  const first = rows[0].venue.name;
  if (rows.length === 1) {
    return `Top fit is ${first}. Want me to call them?`;
  }
  return `Top fit is ${first}. Want the other names, or should I call ${first}?`;
}

export function otherNames(result: SearchResponse, limit = 5) {
  return result.results.slice(1, limit).map((r) => r.venue.name);
}

export function compactCandidate(r: RankedCandidate, rank: number) {
  return {
    rank,
    venue: r.venue.name,
    venue_id: r.venue.id,
    address: r.venue.address,
    neighborhood: r.venue.neighborhood,
    space: r.space.name,
    space_id: r.space.id,
    rooms: r.rooms.map((s) => ({
      name: s.name,
      seated: s.seated_capacity,
      standing: s.standing_capacity,
    })),
    commute: formatMinutes(r.commute.duration_minutes, r.commute.mode),
    seated: r.capacity.seated,
    standing: r.capacity.standing,
    price: speakPrice(r),
    trust: speakTrust(r),
    dietary: r.venue.dietary_notes,
    menu: r.venue.menu_url ? "menu on file" : null,
    phone: r.venue.events_phone,
    email: r.venue.events_email,
    why: r.score_reasons[0] ?? null,
    spoken: speakCandidate(r, rank),
  };
}
