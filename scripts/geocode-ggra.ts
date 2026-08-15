import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { ParsedVenue } from "./parse-ggra";

const SF = { minLon: -122.55, maxLon: -122.35, minLat: 37.7, maxLat: 37.84 };
const UA = "PrivateDiningFinder/1.0 (research ingest; local; contact via repo)";
const cachePath = join(process.cwd(), "data", "ggra-geocode-cache.json");
const parsedPath = join(process.cwd(), "data", "ggra-parsed.json");
const outPath = join(process.cwd(), "data", "ggra-geocoded.json");

type Geo = {
  lat: number | null;
  lng: number | null;
  address: string | null;
  address_trust: "verified" | "likely" | "unresolved";
  label: string | null;
};

const cache: Record<string, Geo> = existsSync(cachePath)
  ? JSON.parse(readFileSync(cachePath, "utf8"))
  : {};

function inSf(lat: number, lon: number) {
  return lon >= SF.minLon && lon <= SF.maxLon && lat >= SF.minLat && lat <= SF.maxLat;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

const OUTSIDE = /cupertino|oakland|menlo|palo alto|san jose|berkeley/i;
const FORCE_UNRESOLVED = /^(wilder)$/i;

async function geocode(name: string): Promise<Geo> {
  if (FORCE_UNRESOLVED.test(name)) {
    const miss: Geo = {
      lat: null,
      lng: null,
      address: null,
      address_trust: "unresolved",
      label: "Ambiguous name — street collision, not trusted",
    };
    cache[name] = miss;
    return miss;
  }
  if (cache[name]) return cache[name];
  if (OUTSIDE.test(name)) {
    const miss: Geo = {
      lat: null,
      lng: null,
      address: null,
      address_trust: "unresolved",
      label: "Outside SF bbox (name)",
    };
    cache[name] = miss;
    return miss;
  }
  const q = `${name}, San Francisco, CA`;
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "3");
  url.searchParams.set("countrycodes", "us");
  url.searchParams.set("viewbox", `${SF.minLon},${SF.maxLat},${SF.maxLon},${SF.minLat}`);
  url.searchParams.set("bounded", "1");
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!res.ok) {
    console.log("nominatim", res.status, name);
    return { lat: null, lng: null, address: null, address_trust: "unresolved", label: null };
  }
  const rows = (await res.json()) as {
    lat: string;
    lon: string;
    display_name: string;
    importance?: number;
    type?: string;
  }[];
  const hit = rows.find((r) => {
    if (!inSf(Number(r.lat), Number(r.lon))) return false;
    if (new RegExp(`^${name}\\s+Street\\b`, "i").test(r.display_name)) return false;
    return true;
  });
  const geo: Geo = hit
    ? {
        lat: Number(hit.lat),
        lng: Number(hit.lon),
        address: hit.display_name,
        address_trust: (hit.importance ?? 0) > 0.4 ? "likely" : "likely",
        label: hit.display_name,
      }
    : {
        lat: null,
        lng: null,
        address: null,
        address_trust: "unresolved",
        label: rows[0]?.display_name ?? "no nominatim hit in SF bbox",
      };
  cache[name] = geo;
  writeFileSync(cachePath, JSON.stringify(cache, null, 2));
  return geo;
}

async function main() {
  const parsed = JSON.parse(readFileSync(parsedPath, "utf8")) as {
    venues: ParsedVenue[];
    retrieved_at: string;
    source: string;
  };
  const out = [];
  for (const [i, v] of parsed.venues.entries()) {
    const cached = Boolean(cache[v.name]) && !FORCE_UNRESOLVED.test(v.name);
    const geo = await geocode(v.name);
    out.push({ ...v, ...geo });
    console.log(
      `${i + 1}/${parsed.venues.length} ${v.name} → ${geo.address_trust} ${geo.lat ?? ""}`,
    );
    if (!cached) await sleep(1100);
  }
  writeFileSync(
    outPath,
    JSON.stringify(
      {
        retrieved_at: parsed.retrieved_at,
        source: parsed.source,
        count: out.length,
        unresolved: out.filter((v) => v.address_trust === "unresolved").length,
        venues: out,
      },
      null,
      2,
    ),
  );
  console.log("wrote", outPath, "unresolved", out.filter((v) => v.address_trust === "unresolved").length);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
