// Reading compatibility is a necessary check, not proof of the word sense.
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import createJiti from "jiti";

const read = (name) => readFile(`app/data/${name}`, "utf8");
const { entries } = JSON.parse(await read("generated/lexicon.json"));
const readings = new Map();
function add(char, reading) {
  if (!char || !reading) return;
  if (!readings.has(char)) readings.set(char, new Set());
  readings.get(char).add(reading);
}
for (const line of (await read("hanja.txt")).split(/\r?\n/)) {
  const [reading, char] = line.split(":", 2);
  if (char && Array.from(char).length === 1) add(char, reading);
}
for (const [char, record] of Object.entries(JSON.parse(await read("generated/unihan-readings.json")))) {
  for (const value of (record.kHangul ?? "").split(/\s+/)) add(char, value.split(":")[0]);
}

const mismatches = [];
let checked = 0;
function check(form, reading) {
  if (!reading || !/[\p{Unified_Ideograph}\uF900-\uFAFF]/u.test(form)) return;
  const chars = form.match(/[\p{Unified_Ideograph}\uF900-\uFAFF가-힣]/gu) ?? [];
  const syllables = reading.match(/[가-힣]/gu) ?? [];
  checked++;
  if (chars.length !== syllables.length || chars.some((char, i) =>
    char !== syllables[i] && !readings.get(char)?.has(syllables[i]))) {
    mismatches.push({ form, reading });
  }
}
for (const entry of entries) {
  check(entry.hanja, entry.hangul);
  for (const form of entry.alternateHanja ?? []) check(form, entry.hangul);
  for (const item of [...entry.alternateForms ?? [], ...entry.searchForms ?? []]) check(item.form, item.reading);
  for (const { formOf } of entry.definitions) if (formOf) check(formOf.form, formOf.reading);
}
console.log(`Checked ${checked} spellings across ${entries.length} entries`);
assert.deepEqual(mismatches, [], "Review unexpected Hanja readings against a dictionary");

const { GET } = createJiti(fileURLToPath(import.meta.url))("../../app/api/search/search.ts");
async function search(query) {
  const nextUrl = new URL("http://localhost/api/search");
  nextUrl.searchParams.set("q", query);
  const response = await GET({ nextUrl });
  assert.equal(response.status, 200);
  return response.json();
}
// National Institute of Korean Language, Korean Basic Dictionary, entry 61280.
const reporter = (await search("記者")).entries;
assert.equal(reporter[0].hangul, "기자");
assert(!reporter.some((entry) => entry.hangul === "기사"));
const homophones = (await search("기자")).entries;
assert(homophones.find((entry) => entry.hanja === "記者")?.proficiency?.length);
assert(!homophones.find((entry) => entry.hanja === "기자")?.proficiency?.length);
assert((await search("기사")).entries.some((entry) => entry.hanja === "記事"));
assert((await search("𠃗")).hanjaCharacters[0].eum.includes("울"));
