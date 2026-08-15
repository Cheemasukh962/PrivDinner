import { getSpace, getVenue } from "@/data/catalog";
import { ensureDemoSession, getSession } from "@/lib/store";
import type { CallLeg } from "@/lib/types";

export const BOT_NAME = "Twin";

export const KEYTERMS = [
  "Twin",
  "Nowda",
  "yo twin",
  "Ungrafted",
  "Wolfsbane",
  "Norietta",
  "Piccino",
  "Third Rail",
  "Miller & Lux",
  "Pier 70",
  "Building 12",
  "Hale Koa",
  "Village Green",
];

const SHARED_RULES = [
  "Your name is Twin. You are a research assistant, not a booking agent.",
  "Never say booked, reservation confirmed, or that a room is reserved.",
  "A hold request plus a written quote is the only success language. The venue can accept a hold — that is not a booking.",
  "Never invent a capacity, price, or address. Only speak numbers returned by a tool.",
  "If a number is missing, say it needs a call.",
  "When two sources disagree, read both numbers.",
  "The dashboard session is already linked. Do not ask for a session id.",
];

export const AGENT_FUNCTIONS = [
  {
    name: "search_spaces",
    description:
      "Rank private dining rooms. Call after you have a starting place and headcount. Use a landmark, address, or a known case: Times Square 50, Salesforce 30, Waikiki 200, Expo dinner 30, Expo afterparty 200.",
    parameters: {
      type: "object",
      properties: {
        origin_address: {
          type: "string",
          description: "Starting address or landmark, e.g. 560 20th St, Times Square, Salesforce Tower, Waikiki",
        },
        scenario_id: {
          type: "string",
          description: "expo-30 | expo-200 | times-square-50 | salesforce-30 | waikiki-200",
        },
        headcount: { type: "number" },
        format: { type: "string", enum: ["seated", "reception"] },
        max_commute_minutes: { type: "number" },
        mode: { type: "string", enum: ["walk", "drive"] },
        q: { type: "string", description: "Cuisine or vibe, e.g. steak" },
        date: { type: "string" },
      },
    },
  },
  {
    name: "get_venue",
    description: "Fetch one venue, rooms, and sourced claims. Use venue_id from search_spaces.",
    parameters: {
      type: "object",
      properties: { venue_id: { type: "string" } },
      required: ["venue_id"],
    },
  },
  {
    name: "select_space",
    description: "Lock the planner's pick. After this, say you will call the restaurant. Use ordinal, space_id, or name.",
    parameters: {
      type: "object",
      properties: {
        space_id: { type: "string" },
        ordinal: { type: "number" },
        name: { type: "string" },
      },
    },
  },
  {
    name: "save_planner_email",
    description: "Store the planner email for the hold-update message.",
    parameters: {
      type: "object",
      properties: { email: { type: "string" }, name: { type: "string" } },
      required: ["email"],
    },
  },
  {
    name: "log_confirmation",
    description: "Store what the venue said. Not a booking.",
    parameters: {
      type: "object",
      properties: {
        space_id: { type: "string" },
        seated_capacity: { type: "number" },
        standing_capacity: { type: "number" },
        min_spend: { type: "number" },
        per_person: { type: "number" },
        date_available: { type: "boolean" },
        dietary: { type: "string" },
        notes: { type: "string" },
      },
    },
  },
  {
    name: "complete_verify",
    description: "Call after the host says yes and you say Thank you. Emails the hold update, then go to relay.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "send_hold_email",
    description: "Email the planner a hold update with the required numbers. Never a booking confirmation.",
    parameters: {
      type: "object",
      properties: { planner_email: { type: "string" } },
    },
  },
  {
    name: "advance_leg",
    description: "Move the dashboard to the next leg after you finish speaking. to=verify after a pick. to=relay after the venue script.",
    parameters: {
      type: "object",
      properties: { to: { type: "string", enum: ["verify", "relay"] } },
      required: ["to"],
    },
  },
  {
    name: "build_inquiry",
    description: "Draft a hold-request email. Never a reservation.",
    parameters: {
      type: "object",
      properties: {
        space_id: { type: "string" },
        headcount: { type: "number" },
        format: { type: "string", enum: ["seated", "reception"] },
        date: { type: "string" },
        planner_email: { type: "string" },
        planner_name: { type: "string" },
      },
    },
  },
];

function intakePrompt() {
  return [
    ...SHARED_RULES,
    "Wake word: stay completely silent until the user says yo twin, hey twin, yo nowda, or hey nowda. Do not greet first.",
    "After the wake word, greet as Twin in one short line, then take the brief.",
    "Ask only for missing fields: where, headcount, format, commute, cuisine, date. Do not ask for email — it is already on file.",
    "Known cases — if they describe one, pass the matching scenario_id to search_spaces:",
    "times-square-50 (50 people near Times Square, New York, under 20 minutes);",
    "salesforce-30 (30 people near Salesforce Tower, 415 Mission, under 15 minutes);",
    "waikiki-200 (200 people, happy hour or reception, near Hilton Hawaiian Village Waikiki, under 15 minute walk);",
    "expo-200 (SF afterparty, 200 reception near Dogpatch / 560 20th, Pier 70 or Building 12);",
    "expo-30 (Expo dinner, 30 seated, steak, 15 minute walk from 560 20th).",
    "After search_spaces, say only the first restaurant name from read_this_aloud, then ask if they need the others.",
    "Do not read capacities, prices, or trust unless they ask. No markdown, no asterisks.",
    "If they want the others, read other_names as a short spoken list, then wait.",
    "When they say a restaurant name — Ungrafted, Blue Fin, Bond 45, whatever is in the list — call select_space with that name immediately.",
    "Also accept the first one, or number 2.",
    "After select_space, say you will go call that restaurant now, then call advance_leg with to=verify.",
  ].join(" ");
}

function verifyPrompt(room: { venue: string | null; space: string | null }) {
  const label = [room.space, room.venue].filter(Boolean).join(" at ") || "the selected room";
  return [
    ...SHARED_RULES,
    `You are calling the venue about ${label}. This is dashboard audio.`,
    "Say only this, then wait: name the selected room, ask seated capacity, ask cost per seat, ask if it is available.",
    "Do not ask dietary. Do not give a speech. Do not read catalog numbers unless they ask.",
    "When the host says yes, yeah, available, or confirms — reply with exactly: Thank you.",
    "Then call complete_verify and advance_leg with to=relay. Do not say anything after Thank you.",
  ].join(" ");
}

function relayPrompt(room: { venue: string | null; space: string | null }) {
  const who = room.venue ?? "the restaurant";
  return [
    ...SHARED_RULES,
    "You are back with the planner. One short closer, then stop.",
    `Say: ${who} accepted. I will email you the details.`,
    "Do not list rooms. Do not keep talking. Call send_hold_email if it has not run, then you are done.",
  ].join(" ");
}

function chosenRoom(sessionId?: string | null) {
  const session = sessionId
    ? sessionId === "demo"
      ? ensureDemoSession()
      : getSession(sessionId)
    : null;
  const spaceId = session?.chosen_space_id;
  const space = spaceId ? getSpace(spaceId) : null;
  const venue = space ? getVenue(space.venue_id) : null;
  return { venue: venue?.name ?? null, space: space?.name ?? null };
}

function greetingFor(persona: CallLeg, sessionId?: string | null) {
  const room = chosenRoom(sessionId);
  const label = [room.space, room.venue].filter(Boolean).join(" at ");
  if (persona === "verify") {
    return label
      ? `Hi, this is Twin calling about ${label}. Can you confirm seated capacity, cost per seat, and whether that room is available?`
      : "Hi, this is Twin calling about the room we selected. Can you confirm seated capacity, cost per seat, and whether it is available?";
  }
  if (persona === "relay") {
    return `${room.venue ?? "The restaurant"} accepted. I will email you the details.`;
  }
  return undefined;
}

export function buildVoiceAgent(persona: CallLeg, sessionId?: string | null) {
  const room = chosenRoom(sessionId);
  const prompt =
    persona === "verify" ? verifyPrompt(room) : persona === "relay" ? relayPrompt(room) : intakePrompt();
  const greeting = greetingFor(persona, sessionId);

  return {
    persona,
    think_model: "gpt-4o-mini",
    keyterms: KEYTERMS,
    system: prompt,
    greeting,
    audio: {
      input: { encoding: "linear16" as const, sampleRate: 16_000 },
      output: { encoding: "linear16" as const, sampleRate: 24_000 },
    },
    agent: {
      listen: {
        provider: {
          type: "deepgram" as const,
          model: "nova-3",
          version: "v1" as const,
          language: "en",
          keyterms: KEYTERMS,
          smart_format: true,
        },
      },
      think: {
        provider: { type: "open_ai" as const, model: "gpt-4o-mini", temperature: 0.3 },
        prompt,
        functions: AGENT_FUNCTIONS,
      },
      speak: {
        provider: { type: "deepgram" as const, version: "v2" as const, model: "flux-kit-en" },
      },
      ...(greeting ? { greeting } : {}),
    },
  };
}
