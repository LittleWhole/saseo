// Read Unihan_Variants.txt from stdin. Retain only attested dictionary pairs.
// Unicode data © Unicode, Inc. See app/data/sources/UNICODE-LICENSE.txt.
import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
const dir = "app/data/generated";
const { entries } = JSON.parse(await readFile(`${dir}/lexicon.json`, "utf8"));
const needed = new Set();
for (const entry of entries) {
  const chars = Array.from(entry.hanja);
  for (const other of [...entry.alternateHanja ?? [], ...(entry.alternateForms ?? []).map(a => a.form)]) {
    const alt = Array.from(other);
    if (alt.length !== chars.length) continue;
    chars.forEach((c, i) => { if (c !== alt[i]) needed.add(c + alt[i]); });
  }
}
const pairs = {};
const char = value => String.fromCodePoint(parseInt(value.slice(2), 16));
let version;
for await (const line of createInterface({ input: process.stdin })) {
  if (line.startsWith("# Unicode Version ")) version = line.split(" ").pop();
  if (!line.startsWith("U+")) continue;
  const [from, field, values] = line.split("\t");
  if (field === "kSpoofingVariant") continue;
  for (const value of values.split(" ")) {
    const key = char(from) + char(value);
    if (needed.has(key)) (pairs[key] ??= []).push(field);
  }
}
if (!version || !Object.keys(pairs).length) throw Error("Missing Unihan variant data");
await writeFile(`${dir}/variants.json`, JSON.stringify({ version, pairs }, null, 2) + "\n");
console.log(Object.keys(pairs).length, "directional variant pairs");
