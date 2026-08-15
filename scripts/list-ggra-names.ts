import { readFileSync } from "node:fs";

const html = readFileSync("data/ggra-raw.html", "utf8");
const names = [...html.matchAll(/<strong>(?:<a[^>]*>)?\s*([^<]{2,80})\s*(?:<\/a>)?<\/strong>/gi)].map((m) =>
  m[1].replace(/\s+/g, " ").trim(),
);
const uniq = [...new Set(names)].filter((n) => !/^(Capacity|Contact|Phone)/i.test(n));
console.log("strong names", uniq.length);
for (const n of uniq) console.log(n);
