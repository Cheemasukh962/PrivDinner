import { NextResponse } from "next/server";

const KEYTERMS = [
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
  "You are a research assistant, not a booking agent.",
  "Never say booked, reservation confirmed, or that a room is held until the venue says so in a tool result.",
  "Never invent a capacity, price, or address. Only speak numbers returned by a tool.",
  "If a number is missing, say it needs a call.",
  "When two sources disagree, read both numbers.",
  "Request a hold and a written quote. Never claim the event is booked.",
];

export async function GET(req: Request) {
  const persona = new URL(req.url).searchParams.get("persona") ?? "intake";

  const intake = {
    persona: "intake",
    think_model: "claude-sonnet",
    keyterms: KEYTERMS,
    system: [
      ...SHARED_RULES,
      "Ask only for missing brief fields: where, headcount, format, commute, cuisine, date.",
      "After search_spaces, read the top 3 with trust labels out loud.",
      "Accept ordinal picks: the second one, number 3.",
    ].join(" "),
  };

  const verify = {
    persona: "verify",
    think_model: "claude-sonnet",
    keyterms: KEYTERMS,
    system: [
      ...SHARED_RULES,
      "Identify yourself as an AI assistant calling on behalf of a planner.",
      "This call may be recorded. California is all-party consent — always disclose recording.",
      "Ask only: seated and standing capacity, min spend or per-person, date availability, dietary.",
      "Read back what you heard. Request a hold and a written quote. Thank them. Hang up.",
    ].join(" "),
  };

  return NextResponse.json(persona === "verify" ? verify : intake);
}
