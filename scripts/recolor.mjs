import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function walk(dir, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, acc);
    else if (entry.name.endsWith(".astro")) acc.push(path);
  }
  return acc;
}

const reps = [
  [/ring-ink\/10/g, "ring-line"],
  [/ring-ink\/15/g, "ring-line"],
  [/border-ink\/10/g, "border-line"],
  [/text-ink\/(?:80|75|70|65|60|55|50)/g, "text-mute"],
];

let count = 0;
for (const file of walk("src")) {
  const source = readFileSync(file, "utf8");
  const next = reps.reduce((text, [from, to]) => text.replace(from, to), source);
  if (next !== source) {
    writeFileSync(file, next);
    count += 1;
    console.log(file);
  }
}
console.log("files", count);
