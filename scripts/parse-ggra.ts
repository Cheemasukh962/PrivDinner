import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type ParsedRoom = {
  name: string;
  seated: number | null;
  standing: number | null;
  raw: string;
  privacy: "private" | "semi_private" | "buyout" | "outdoor";
};

export type ParsedVenue = {
  name: string;
  website_url: string | null;
  events_email: string | null;
  events_phone: string | null;
  capacity_raw: string | null;
  rooms: ParsedRoom[];
};

function decode(html: string) {
  return html
    .replace(/&#8211;/g, "–")
    .replace(/&#8217;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractEmail(text: string): string | null {
  const m = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return m ? m[0].toLowerCase() : null;
}

function extractPhone(text: string): string | null {
  const m = text.match(/\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
  return m ? m[0] : null;
}

function num(s: string): number | null {
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function privacyOf(name: string): ParsedRoom["privacy"] {
  const t = name.toLowerCase();
  if (t.includes("buyout") || t.includes("full restaurant") || t.includes("entire")) return "buyout";
  if (t.includes("patio") || t.includes("garden") || t.includes("outdoor") || t.includes("terrace"))
    return "outdoor";
  if (t.includes("semi")) return "semi_private";
  return "private";
}

function parseRooms(raw: string): ParsedRoom[] {
  if (!raw) return [];
  const text = raw.replace(/\s+/g, " ").trim();
  const chunks = text
    .split(/\s*(?:\/\/|\||;|\n)\s*/)
    .flatMap((c) => c.split(/\s{2,}/))
    .map((c) => c.trim())
    .filter((c) => c.length > 2);

  const rooms: ParsedRoom[] = [];

  const pair =
    /(.{0,60}?)(\d{1,4})\s*(?:\+|–|-|to)?\s*(?:\d{1,4})?\s*(?:guests?\s+)?seated(?:\s+and|\s+or|,)?\s*(\d{1,4})?\s*(?:guests?\s+)?(?:standing|reception|cocktail)?/i;
  const named =
    /([A-Za-z][\w'’&.\-\s]{1,50}?)\s*(?:[:=–—-]|capacity)\s*(?:up to\s*)?(\d{1,4})\+?(?:\s*(?:seated|guests?|ppl|people))?/i;
  const only = /(?:up to\s*)?(\d{1,4})\+?\s*(?:guests?|people|ppl)?/i;

  for (const chunk of chunks.length ? chunks : [text]) {
    const seatedStand = chunk.match(
      /(.{0,50}?)(\d{1,4})\s*(?:guests?\s+)?seated(?:\s*(?:or|and|,)\s*)(\d{1,4})\s*(?:guests?\s+)?(?:standing|reception)?/i,
    );
    if (seatedStand) {
      rooms.push({
        name: (seatedStand[1] || "Private dining").replace(/[:–—-]\s*$/, "").trim() || "Private dining",
        seated: num(seatedStand[2]),
        standing: num(seatedStand[3]),
        raw: chunk,
        privacy: privacyOf(chunk),
      });
      continue;
    }
    const standSeat = chunk.match(
      /(.{0,50}?)(\d{1,4})\s*(?:guests?\s+)?(?:standing|reception)(?:\s*(?:or|and|,)\s*)(\d{1,4})\s*(?:guests?\s+)?seated/i,
    );
    if (standSeat) {
      rooms.push({
        name: (standSeat[1] || "Private dining").replace(/[:–—-]\s*$/, "").trim() || "Private dining",
        seated: num(standSeat[3]),
        standing: num(standSeat[2]),
        raw: chunk,
        privacy: privacyOf(chunk),
      });
      continue;
    }
    const namedCap = chunk.match(named);
    if (namedCap && namedCap[1].length > 2 && !/contact|email|phone/i.test(namedCap[1])) {
      const n = num(namedCap[2]);
      const standing = /stand|reception|cocktail/i.test(chunk) && !/seated/i.test(chunk);
      rooms.push({
        name: namedCap[1].replace(/[:–—-]\s*$/, "").trim(),
        seated: standing ? null : n,
        standing: standing || /stand|reception/i.test(chunk) ? n : null,
        raw: chunk,
        privacy: privacyOf(namedCap[1] + chunk),
      });
      continue;
    }
    const lone = chunk.match(only);
    if (lone && rooms.length === 0) {
      const n = num(lone[1]);
      rooms.push({
        name: /buyout/i.test(chunk) ? "Full buyout" : "Private dining",
        seated: n,
        standing: /stand|reception/i.test(chunk) ? n : null,
        raw: chunk,
        privacy: privacyOf(chunk),
      });
    }
  }

  if (rooms.length === 0 && pair.test(text)) {
    const m = text.match(/(\d{1,4}).{0,20}seated.{0,20}(\d{1,4})/i);
    if (m) {
      rooms.push({
        name: "Private dining",
        seated: num(m[1]),
        standing: num(m[2]),
        raw: text,
        privacy: "private",
      });
    }
  }

  const seen = new Set<string>();
  return rooms.filter((r) => {
    const key = `${r.name}|${r.seated}|${r.standing}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return (r.seated != null && r.seated > 0) || (r.standing != null && r.standing > 0);
  });
}

function parseHtml(html: string): ParsedVenue[] {
  const start = html.indexOf("25lusk.com");
  const end = html.lastIndexOf("Wooden Spoon");
  const slice = start >= 0 ? html.slice(Math.max(0, start - 240), end > start ? end + 3000 : undefined) : html;
  const venues: ParsedVenue[] = [];
  const re =
    /<li[^>]*>\s*(?:<p>)?\s*(?:<a[^>]*href="([^"]*)"[^>]*>\s*)?<strong>\s*(?:<a[^>]*href="([^"]*)"[^>]*>\s*)?([^<]+?)\s*(?:<\/a>)?\s*<\/strong>\s*(?:<\/a>)?(?:<\/p>)?\s*(<ul>[\s\S]*?<\/ul>)?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(slice))) {
    const name = decode(m[3] ?? "").replace(/:$/, "");
    if (!name || name.length < 2 || name.length > 90) continue;
    if (/^capacity|^contact|^phone|^home|^resources|^membership/i.test(name)) continue;
    const innerText = decode(m[4] ?? "");
    const capMatch = innerText.match(/capacity:\s*([\s\S]*?)(?:contact:|$)/i);
    const capacity_raw = capMatch ? capMatch[1].trim() : /capacity/i.test(innerText) ? innerText : null;
    const href = m[1] || m[2] || null;
    venues.push({
      name,
      website_url: href && !href.includes("mailto:") && !href.includes("@") ? href : null,
      events_email: extractEmail(innerText),
      events_phone: extractPhone(innerText),
      capacity_raw,
      rooms: parseRooms(capacity_raw ?? ""),
    });
  }

  const seen = new Set<string>();
  return venues.filter((v) => {
    const key = v.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const MANUAL: ParsedVenue[] = [
  {
    name: "Superprime",
    website_url: "https://www.superprimesf.com",
    events_email: "events@superprimesf.com",
    events_phone: null,
    capacity_raw:
      "Private Dining – 16 guests seated / 25 standing // Restaurant Buyout – 50 seated / 120 standing",
    rooms: [
      {
        name: "Private Dining",
        seated: 16,
        standing: 25,
        raw: "Private Dining – 16 guests seated / 25 standing",
        privacy: "private",
      },
      {
        name: "Restaurant Buyout",
        seated: 50,
        standing: 120,
        raw: "Restaurant Buyout – 50 seated / 120 standing",
        privacy: "buyout",
      },
    ],
  },
  {
    name: "Teakwood by Burma Love",
    website_url: null,
    events_email: "events@burmainc.com",
    events_phone: null,
    capacity_raw: "Indoor private dining – 25 people",
    rooms: [
      {
        name: "Indoor private dining",
        seated: 25,
        standing: null,
        raw: "Indoor private dining – 25 people",
        privacy: "private",
      },
    ],
  },
  {
    name: "The Wild",
    website_url: null,
    events_email: "benlee@thewildsf.com",
    events_phone: null,
    capacity_raw: "Private Dining – 12 guests // Restaurant Buyout – 30 seated / 50 standing",
    rooms: [
      {
        name: "Private Dining",
        seated: 12,
        standing: null,
        raw: "Private Dining – 12 guests",
        privacy: "private",
      },
      {
        name: "Restaurant Buyout",
        seated: 30,
        standing: 50,
        raw: "Restaurant Buyout – 30 seated / 50 standing",
        privacy: "buyout",
      },
    ],
  },
];

const html = readFileSync(join(process.cwd(), "data", "ggra-raw.html"), "utf8");
const venues = parseHtml(html);
for (const extra of MANUAL) {
  if (!venues.some((v) => v.name.toLowerCase() === extra.name.toLowerCase())) {
    venues.push(extra);
  }
}
writeFileSync(
  join(process.cwd(), "data", "ggra-parsed.json"),
  JSON.stringify({ retrieved_at: "2026-08-14", source: "https://ggra.org/private-dining-guide/", count: venues.length, venues }, null, 2),
);
console.log(`parsed ${venues.length} GGRA venues`);
const withRooms = venues.filter((v) => v.rooms.length > 0).length;
const withEmail = venues.filter((v) => v.events_email).length;
console.log(`rooms ${withRooms} · emails ${withEmail}`);
