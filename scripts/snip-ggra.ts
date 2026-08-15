import { readFileSync } from "node:fs";
const html = readFileSync("data/ggra-raw.html", "utf8");
for (const name of ["Flores", "25 Lusk", "Wooden Spoon", "Perbacco", "Biscuit"]) {
  const i = html.indexOf(name);
  console.log("\n====", name, "idx", i);
  if (i >= 0) console.log(html.slice(Math.max(0, i - 80), i + 160).replace(/\s+/g, " "));
}
