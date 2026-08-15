import { claimsForVenue, getSpace, getVenue, spacesForVenue } from "@/data/catalog";
import { sendMail } from "@/lib/email";
import { formatPrice, trustLabel } from "@/lib/format";
import { geocodeQueryAsync } from "@/lib/geocode";
import { buildInquiry } from "@/lib/inquiry";
import { PLANNER_EMAIL } from "@/lib/planner-email";
import { runSearch } from "@/lib/search";
import { compactCandidate, otherNames, speakShortlist } from "@/lib/spoken";
import { addAgentEvent, attachSearch, ensureDemoSession, getSession, updateSession } from "@/lib/store";
import type {
  CallLeg,
  CommuteMode,
  EventFormat,
  Origin,
  ScenarioId,
  SearchRequest,
} from "@/lib/types";

function sessionById(sessionId: string | undefined) {
  if (!sessionId) return null;
  return sessionId === "demo" ? ensureDemoSession() : getSession(sessionId);
}

function inferScenario(args: Record<string, unknown>): ScenarioId | undefined {
  const explicit = str(args.scenario_id) as ScenarioId | undefined;
  if (explicit) return explicit;
  const blob = [str(args.origin_address), str(args.q), str(args.origin)].join(" ").toLowerCase();
  const head = num(args.headcount);
  if (/times square|1560 broadway/.test(blob)) return "times-square-50";
  if (/salesforce|415 mission/.test(blob)) return "salesforce-30";
  if (/waikiki|hilton hawaiian|kalia|honolulu/.test(blob)) return "waikiki-200";
  if (
    /afterparty|sf after ?party|san francisco after|pier 70|building 12|midway/.test(blob) ||
    (head != null && head >= 150 && /expo|dogpatch|20th|san francisco/.test(blob))
  ) {
    return "expo-200";
  }
  if (/expo|dogpatch|560 20th|ungrafted|yc intern/.test(blob)) return "expo-30";
  return undefined;
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function num(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return undefined;
}

function compactSearch(result: ReturnType<typeof runSearch>) {
  return {
    origin: result.query.origin_resolved.label,
    headcount: result.query.headcount,
    format: result.query.format,
    commute: `${result.query.max_commute_minutes} min ${result.query.mode}`,
    count: result.results.length,
    rejected_count: result.rejected.length,
    read_this_aloud: speakShortlist(result, 5),
    first: result.results[0] ? compactCandidate(result.results[0], 1) : null,
    other_names: otherNames(result, 5),
    top: result.results.slice(0, 5).map((r, i) => compactCandidate(r, i + 1)),
    note: "Say read_this_aloud only. If they want the others, read other_names as a short list. If they say a restaurant name, call select_space with that name.",
  };
}

async function searchSpaces(sessionId: string | undefined, args: Record<string, unknown>) {
  const session = sessionById(sessionId);
  const originArg = args.origin && typeof args.origin === "object" ? (args.origin as Origin) : null;
  const originAddress =
    str(args.origin_address) ?? originArg?.address ?? session?.brief.origin?.address;
  let lat = num(args.lat) ?? originArg?.lat ?? session?.brief.origin?.lat;
  let lng = num(args.lng) ?? originArg?.lng ?? session?.brief.origin?.lng;
  let label = originAddress;

  if (originAddress && (lat == null || lng == null)) {
    const geo = await geocodeQueryAsync(originAddress);
    if (geo) {
      lat = geo.lat;
      lng = geo.lng;
      label = geo.label;
    }
  }

  const input: Partial<SearchRequest> = {
    scenario_id: inferScenario(args) ?? (session?.brief.scenario_id as ScenarioId | undefined),
    origin:
      lat != null && lng != null
        ? { lat, lng, address: label }
        : originAddress
          ? { address: originAddress }
          : session?.brief.origin,
    headcount: num(args.headcount) ?? session?.brief.headcount,
    format: (str(args.format) as EventFormat | undefined) ?? session?.brief.format,
    max_commute_minutes: num(args.max_commute_minutes) ?? session?.brief.max_commute_minutes,
    mode: (str(args.mode) as CommuteMode | undefined) ?? session?.brief.mode,
    q: str(args.q) ?? session?.brief.q,
    date: str(args.date) ?? session?.brief.date,
  };

  try {
    const result = runSearch(input);
    if (sessionId) attachSearch(sessionId, result.query, result);
    return compactSearch(result);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "search failed",
      hint: "Need a starting address, landmark, or scenario_id such as expo-30.",
    };
  }
}

function getVenueTool(args: Record<string, unknown>) {
  const venueId = str(args.venue_id);
  if (!venueId) return { error: "venue_id required" };
  const venue = getVenue(venueId);
  if (!venue) return { error: "not found" };
  return {
    venue: {
      id: venue.id,
      name: venue.name,
      address: venue.address,
      events_phone: venue.events_phone,
      events_email: venue.events_email,
    },
    spaces: spacesForVenue(venueId).map((s) => ({
      id: s.id,
      name: s.name,
      seated: s.seated_capacity,
      standing: s.standing_capacity,
    })),
    claims: claimsForVenue(venueId)
      .slice(0, 12)
      .map((c) => ({
        kind: c.kind,
        value: c.value_numeric ?? c.value_text,
        source: c.source_name,
        trust: c.trust,
      })),
  };
}

function selectSpace(sessionId: string | undefined, args: Record<string, unknown>) {
  const session = sessionById(sessionId);
  if (!session) return { error: "session not found" };

  let spaceId = str(args.space_id) ?? null;
  const ordinal = num(args.ordinal);
  const name = str(args.name) ?? str(args.venue_name);

  if (!spaceId && ordinal != null && session.last_search) {
    spaceId = session.last_search.results[ordinal - 1]?.space.id ?? null;
  }
  if (!spaceId && name && session.last_search) {
    const q = name.toLowerCase();
    const hit = session.last_search.results.find(
      (r) => r.venue.name.toLowerCase().includes(q) || r.space.name.toLowerCase().includes(q),
    );
    spaceId = hit?.space.id ?? null;
  }
  if (!spaceId) return { error: "Could not resolve space" };

  const space = getSpace(spaceId);
  const venue = space ? getVenue(space.venue_id) : null;
  updateSession(session.id, { chosen_space_id: spaceId, status: "awaiting_pick" });
  addAgentEvent(session.id, "select", `Selected ${venue?.name ?? spaceId} / ${space?.name ?? ""}`);
  return {
    session_id: session.id,
    chosen_space_id: spaceId,
    venue: venue?.name,
    space: space?.name,
    next: "Say you will go call the restaurant, then the dashboard will play the venue leg.",
    advance: "verify" as const,
  };
}

function logConfirmation(sessionId: string | undefined, args: Record<string, unknown>) {
  if (!sessionById(sessionId) || !sessionId) return { error: "session not found" };
  const fields = {
    seated_capacity: num(args.seated_capacity),
    standing_capacity: num(args.standing_capacity),
    min_spend: num(args.min_spend),
    per_person: num(args.per_person),
    date_available: args.date_available,
    dietary: str(args.dietary),
    notes: str(args.notes),
  };
  addAgentEvent(sessionId, "confirmation", "Logged venue confirmation (not a booking)", {
    space_id: str(args.space_id),
    fields,
  });
  return { ok: true, note: "Logged. This is not a reservation." };
}

function savePlannerEmail(sessionId: string | undefined, args: Record<string, unknown>) {
  const session = sessionById(sessionId);
  if (!session) return { error: "session not found" };
  const email = str(args.email) ?? str(args.planner_email);
  if (!email || !email.includes("@")) return { error: "Need a real email" };
  updateSession(session.id, {
    brief: { ...session.brief, planner_email: email, planner_name: str(args.name) ?? session.brief.planner_name },
  });
  addAgentEvent(session.id, "email", `Hold-update email set to ${email}`);
  return { ok: true, planner_email: email };
}

function lastConfirmation(sessionId: string) {
  const session = sessionById(sessionId);
  const hit = [...(session?.agent_events ?? [])].reverse().find((e) => e.kind === "confirmation");
  return (hit?.payload.fields as Record<string, unknown> | undefined) ?? {};
}

async function sendHoldEmail(sessionId: string | undefined, args: Record<string, unknown>) {
  const session = sessionById(sessionId);
  if (!session) return { error: "session not found" };
  const spaceId = session.chosen_space_id;
  const space = spaceId ? getSpace(spaceId) : null;
  const venue = space ? getVenue(space.venue_id) : null;
  const ranked = session.last_search?.results.find((r) => r.space.id === spaceId);
  const confirm = lastConfirmation(session.id);
  const to = str(args.planner_email) ?? session.brief.planner_email ?? PLANNER_EMAIL;
  if (!to) {
    return { error: "Need a planner email", hint: "Ask for an email or type it on the dashboard." };
  }

  const seated = num(confirm.seated_capacity) ?? ranked?.capacity.seated ?? space?.seated_capacity;
  const standing = num(confirm.standing_capacity) ?? ranked?.capacity.standing ?? space?.standing_capacity;
  const price = ranked ? formatPrice(ranked.price.amount, ranked.price.currency) : "Needs a call";
  const subject = `Hold update — ${venue?.name ?? "venue"} accepted a hold request`;
  const body = [
    "Private Dining Finder — hold update. This is not a reservation.",
    "The venue accepted a hold request and confirmed the numbers below. This is not a reservation.",
    "",
    `Venue: ${venue?.name ?? "—"}`,
    venue?.address ? `Address: ${venue.address}` : null,
    `Room: ${space?.name ?? "—"}`,
    `Headcount: ${session.brief.headcount ?? "—"} ${session.brief.format ?? ""}`.trim(),
    session.brief.origin?.address ? `From: ${session.brief.origin.address}` : null,
    session.brief.max_commute_minutes != null
      ? `Commute: ${session.brief.max_commute_minutes} min ${session.brief.mode ?? "walk"}`
      : null,
    session.brief.date ? `Date: ${session.brief.date}` : null,
    `Seated capacity: ${seated ?? "Needs a call"}`,
    `Standing capacity: ${standing ?? "Needs a call"}`,
    `Price / min spend: ${num(confirm.min_spend) != null ? formatPrice(num(confirm.min_spend)!, "USD") : price}`,
    ranked ? `Trust: ${trustLabel(ranked.trust_label, ranked.capacity.self_contradicted)}` : null,
    session.brief.q ? `Cuisine / vibe: ${session.brief.q}` : null,
    str(confirm.dietary) ? `Dietary: ${str(confirm.dietary)}` : null,
    "",
    "Next step: keep the hold and get the written quote from the venue.",
  ]
    .filter(Boolean)
    .join("\n");

  if (/\b(reservation confirmed|booking confirmed|we booked|you're booked)\b/i.test(`${subject}\n${body}`)) {
    return { error: "Copy violated hold-only rule" };
  }

  const mail = await sendMail(to, subject, body);
  addAgentEvent(
    session.id,
    "email",
    mail.mailed
      ? `Hold update emailed to ${to}`
      : `Hold email failed for ${to}: ${mail.note}`,
    { mailed: mail.mailed, via: mail.via },
  );
  return { ok: true, to, subject, mail, note: mail.mailed ? "Hold update sent. Not a booking." : mail.note };
}

async function completeVerify(sessionId: string | undefined) {
  const session = sessionById(sessionId);
  if (!session?.chosen_space_id) return { error: "No room selected" };
  const space = getSpace(session.chosen_space_id);
  const venue = space ? getVenue(space.venue_id) : null;
  const ranked = session.last_search?.results.find((r) => r.space.id === session.chosen_space_id);
  const fields = {
    seated_capacity: ranked?.capacity.seated ?? space?.seated_capacity,
    standing_capacity: ranked?.capacity.standing ?? space?.standing_capacity,
    min_spend: ranked?.price.kind === "min_spend" ? ranked.price.amount : undefined,
    per_person: ranked?.price.per_person ? ranked.price.amount : undefined,
    date_available: true,
    dietary: session.brief.dietary?.join(", "),
    notes: "Dashboard demo host used catalog claims. Hold accepted — not a reservation.",
  };
  addAgentEvent(session.id, "confirmation", `${venue?.name ?? "Venue"} accepted a hold request (not a booking)`, {
    space_id: session.chosen_space_id,
    fields,
  });
  updateSession(session.id, { status: "verify" });
  const mail = await sendHoldEmail(session.id, {});
  return {
    ok: true,
    venue: venue?.name,
    space: space?.name,
    fields,
    mail,
    note: "Hold accepted on the demo host. Not a reservation.",
    advance: "relay" as const,
  };
}

function advanceLeg(args: Record<string, unknown>) {
  const to = str(args.to);
  if (to !== "verify" && to !== "relay") return { error: "to must be verify or relay" };
  return { ok: true, advance: to as CallLeg };
}

async function inquiryTool(sessionId: string | undefined, args: Record<string, unknown>) {
  const session = sessionById(sessionId);
  const spaceId = str(args.space_id) ?? session?.chosen_space_id;
  if (!spaceId) return { error: "Need a selected room first" };
  const space = getSpace(spaceId);
  const venue = space ? getVenue(space.venue_id) : null;
  if (!space || !venue) return { error: "unknown space" };

  const packet = buildInquiry(
    {
      space_id: spaceId,
      headcount: num(args.headcount) ?? session?.brief.headcount ?? 30,
      format: (str(args.format) as EventFormat | undefined) ?? session?.brief.format ?? "seated",
      date: str(args.date) ?? session?.brief.date,
      planner_email: str(args.planner_email),
      planner_name: str(args.planner_name),
    },
    venue,
    space,
  );

  const plannerEmail = str(args.planner_email);
  const mail = plannerEmail
    ? await sendMail(
        plannerEmail,
        packet.subject,
        [
          "Private Dining Finder — your inquiry copy.",
          "This is a hold request and written-quote draft. It is not a reservation.",
          "",
          packet.body,
        ].join("\n"),
      )
    : null;

  if (sessionId) addAgentEvent(sessionId, "inquiry", `Drafted hold request for ${venue.name}`);
  return { ...packet, mail, note: "Inquiry drafted — not a booking." };
}

export async function runAgentTool(
  name: string,
  sessionId: string | undefined,
  args: Record<string, unknown>,
) {
  switch (name) {
    case "search_spaces":
      return searchSpaces(sessionId, args);
    case "get_venue":
      return getVenueTool(args);
    case "select_space":
      return selectSpace(sessionId, args);
    case "log_confirmation":
      return logConfirmation(sessionId, args);
    case "save_planner_email":
      return savePlannerEmail(sessionId, args);
    case "complete_verify":
      return completeVerify(sessionId);
    case "send_hold_email":
      return sendHoldEmail(sessionId, args);
    case "advance_leg":
      return advanceLeg(args);
    case "build_inquiry":
      return inquiryTool(sessionId, args);
    default:
      return { error: `Unknown tool: ${name}` };
  }
}
