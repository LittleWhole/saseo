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
  for (const alias of entry.lookupAliases ?? []) check(entry.hanja, alias);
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

// A gloss must stay with the reading indicated by the source row.
const panel = (await search("金樂北邯泌妵謌校女茶乾")).hanjaCharacters;
const glosses = Object.fromEntries(panel.map(char => [char.character, char.hunByEum]));
assert.deepEqual(glosses.金, { 금: ["쇠"], 김: ["사람의 성"] });
assert.deepEqual(glosses.北, { 북: ["북녘"], 배: ["달아날"] });
assert.deepEqual(glosses.樂.요, ["좋아할"]);
assert.deepEqual(glosses.女.여, ["계집"]);
assert.deepEqual(glosses.茶.차, ["차"]);
assert.deepEqual(glosses.校.교, ["학교"]);
assert(glosses.妵.주.includes("사람 이름"));
assert(glosses.邯.감.includes("조나라 서울"));
assert(glosses.泌.필.includes("졸졸흐르는 모양"));
assert(!glosses.乾.간);
assert(panel.find(c => c.character === "謌").notes.includes("歌와 同字"));

for (const [first, second] of [["方位", "防衛"], ["亞洲", "阿洲"], ["封", "鳳"], ["炭", "彈"], ["讚", "贊"]]) {
  const a = entries.find(e => e.hanja === first);
  const b = entries.find(e => e.hanja === second);
  assert(a && b && a.hangul === b.hangul);
  assert(!a.alternateHanja.includes(second));
}
const history = JSON.parse(await read("generated/history.json"));
assert.equal(history.sources["Hunminjeongeum Eonhae"], 1459);
assert.deepEqual(history.words["사람|사〯ᄅᆞᆷ"], [["Hunminjeongeum Haerye", 1446]]);
assert.equal(history.characters["學학"]["Dongguk Jeongun"]["ᅘᅡᆨ〮"], "hhák");
assert.equal(history.characters["校교"]["Hunmong Jahoe"]["교〯"], "kyǒ");
const { displayAlternates } = createJiti(fileURLToPath(import.meta.url))("../../lib/alternates.ts");
for (const [query, hanja, reading, expected] of [
  ["노동 #Yanbian", "勞動", "로동", ["North Korea", "Yanbian", "standard"]],
  ["계렬", "系列", "계렬", ["North Korea", "Yanbian", "dialectal"]],
  ["리익", "利益", "리익", ["North Korea", "Yanbian", "dialectal"]],
  ["료리", "料理", "료리", ["Koryo-mar", "North Korea", "Yanbian", "dialectal", "Russia"]],
  ["력사", "歷史", "력사", ["North Korea"]],
  ["력사 #North-Korea", "轢死", "력사", ["North Korea", "inferred"]],
  ["라사", "螺絲", "라사", ["North Korea", "inferred"]],
  ["량자력학", "量子力學", "량자력학", ["North Korea", "inferred"]],
]) {
  const entry = (await search(query)).entries.find(e => e.hanja === hanja && e.alternateForms?.some(f => f.reading === reading));
  assert(entry, query);
  const forms = displayAlternates(entry.alternateForms, [], hanja, entry.hangul);
  assert.deepEqual(forms.find(f => f.reading === reading)?.labels.sort(), expected.sort());
}
for (const [query, hanja] of [["경리", "驚異"], ["격로", "激怒"]]) {
  const entry = (await search(query)).entries.find(e => e.hanja === hanja);
  assert(entry && !entry.lookupAliases && !entry.alternateForms?.some(f => f.reading === query), query);
}
const alt = displayAlternates([{form:"强國", reading:"강국"}], ["强國"], "強國", "강국");
assert.equal(alt.length, 1);
assert.equal(alt[0].query, "强國");
assert(alt[0].labels.includes("強 → 强 (Simplified character)"));
assert.equal(displayAlternates([{ form: "料理師", reading: "료리사" }], [], "料理師", "요리사")[0].query, "료리사");

for (const spelling of ["3·1 운동", "3.1 운동"]) {
  assert.equal((await search(spelling)).entries[0]?.hangul, "3.1 운동");
}
