import { readFileSync } from "node:fs";
const html = readFileSync("data/ggra-raw.html", "utf8");
const lis = html.split(/<li>\s*<strong>/i).length - 1;
console.log("li>strong count", lis);
const parsed = JSON.parse(readFileSync("data/ggra-parsed.json", "utf8"));
const have = new Set(parsed.venues.map((v: { name: string }) => v.name.toLowerCase()));
const names = [...html.matchAll(/<strong>(?:<a[^>]*>)?\s*([^<]{2,80})\s*(?:<\/a>)?<\/strong>/gi)].map((m) =>
  m[1]
    .replace(/&#8217;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim(),
);
const uniq = [...new Set(names)].filter((n) => !/^(Capacity|Contact|Phone)/i.test(n));
console.log("missing:");
for (const n of uniq) {
  if (!have.has(n.toLowerCase()) && !have.has(n.toLowerCase().replace(/'/g, "'"))) {
    console.log(" -", n);
  }
}
