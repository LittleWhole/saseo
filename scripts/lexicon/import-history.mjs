// Use the repository's Korean Wiktionary JSONL export (Git LFS) at import time.
import { createReadStream } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";

const dir = "app/data/generated";
const read = async (name) => JSON.parse(await readFile(`${dir}/${name}.json`, "utf8"));
const characters = {};
const words = {};
const glosses = {};
const sources = {
  "Dongguk Jeongun": 1448, "Hunminjeongeum Eonhae": 1459,
  "Hunmong Jahoe": 1527, "Gwangju Cheonjamun": 1575, "Sinjeung Yuhap": 1576,
  "Hunmong Jahoe (Wikisource)": 1613,
};
const syllable = /^[\u1100-\u115e\ua960-\ua97c][\u1161-\u11a7\ud7b0-\ud7c6][\u11a8-\u11ff\ud7cb-\ud7fb]?[〮〯]?$/u;
function add(char, reading, source, form, yale) {
  if (!/^[가-힣]$/u.test(reading) || !syllable.test(form?.normalize("NFD"))) return;
  const row = characters[char + reading] ??= {};
  const forms = row[source] ??= {};
  const key = form.normalize("NFC");
  if (!forms[key]) forms[key] = yale?.trim() || "";
}
function cite(word, form, text) {
  const match = text?.match(/attested in (?:the )?([^()\n]+?) \([^)]*\), (1[45]\d\d)/i);
  if (!match || !form || !text.includes("Middle Korean")) return;
  const [, title, date] = match;
  if (/hunmin.*eonhae/i.test(title)) return; // Edition is uncertain.
  const source = title.replace(/,$/, "").replace(/^Hunminjeong'eum haerye$/i, "Hunminjeongeum Haerye");
  const key = word + "|" + form.normalize("NFC");
  const list = words[key] ??= [];
  if (!list.some(([name]) => name === source)) list.push([source, Number(date)]);
}

const lines = createInterface({ input: createReadStream(process.argv[2] ?? "app/data/dict.jsonl") });
for await (const line of lines) {
  if (line.startsWith("version https://git-lfs")) throw Error("Fetch app/data/dict.jsonl with Git LFS first");
  if (!line.trim()) continue;
  const entry = JSON.parse(line);
  if (entry.lang_code !== "ko") continue;
  const text = entry.etymology_text ?? "";
  const templates = entry.etymology_templates ?? [];
  if (entry.pos !== "character") {
    for (const t of templates) {
      if (t.name === "ko-etym-native") cite(entry.word, t.args?.[2], t.expansion);
    }
    const match = text.match(/^(?:Inherited from |From )?Middle Korean ([^\s,]+) [^\n.]*first attested in [^\n.]+/i);
    if (match) cite(entry.word, match[1], match[0]);
    continue;
  }
  if (!/^\p{Unified_Ideograph}$/u.test(entry.word)) continue;
  for (const item of entry.forms ?? []) {
    if (!item.tags?.includes("eumhun")) continue;
    const pair = item.form.trim().match(/^([가-힣 ]+) ([가-힣])$/u);
    if (!pair) continue;
    const values = glosses[entry.word + pair[2]] ??= [];
    if (!values.includes(pair[1])) values.push(pair[1]);
  }
  // Never broadcast a historical reading across a polyphonic entry.
  const readings = new Set((entry.forms ?? []).filter(f => f.tags?.includes("eumhun"))
    .map(f => f.form.trim().match(/\s([가-힣])$/u)?.[1]).filter(Boolean));
  if (readings.size !== 1) continue;
  const [reading] = readings;
  const put = (source, form, yale) => add(entry.word, reading, source, form, yale);
  for (const {name, args} of templates) {
    if (name === "hanja-hunmong") put("Hunmong Jahoe", args[1], args[2]);
    if (name === "hanja-dongguk") put("Dongguk Jeongun", args[1], args[2]);
    if (name !== "hanja-ety") continue;
    for (const [key, value] of Object.entries(args)) {
      if (!/^(dk|m\d*)$/.test(key)) continue;
      put(key === "dk" ? "Dongguk Jeongun" : "Hunmong Jahoe",
        value.match(/lang="okm"[^>]*>([^<]+)/)?.[1], value.match(/Yale:\s*([^)<]+)/)?.[1]);
    }
  }
  for (const [, form, yale, title, year] of text.matchAll(/Recorded as Middle Korean (?:\p{Unified_Ideograph}\/)?([^\s(]+)[^\n]*?\(Yale: ([^)]+)\) in ([^(\n]+) \([^)]*\), (\d{4})/gu)) {
    if (sources[title] === Number(year)) put(title, form, yale);
  }
}
for (const { character, reading, form } of (await read("hunmong-jahoe-readings")).readings) {
  add(character, reading, "Hunmong Jahoe (Wikisource)", form);
}

// Annotated text in the 1459 Worin Seokbo edition, not the 1446 Haerye.
// https://ko.wikisource.org/wiki/훈민정음언해
for (const item of "世세솅〮 宗종조ᇰ 訓훈훈〮 民민민 正정져ᇰ〮 音음ᅙᅳᆷ 國국귁〮 語어ᅌᅥᆼ〯 中중듀ᇰ 文문문 字자ᄍᆞᆼ〮 相상샤ᇰ 流류류ᇢ 通통토ᇰ 言언ᅌᅥᆫ 百백ᄇᆡᆨ〮 姓성셔ᇰ〮 人인ᅀᅵᆫ 日일ᅀᅵᇙ〮 用용요ᇰ〮 書서셩 聲성셔ᇰ 新신신 習습씹〮".split(" ")) {
  add(item[0], item[1], "Hunminjeongeum Eonhae", item.slice(2));
}
const relevant = new Set((await read("lexicon")).entries.flatMap(e =>
  (e.middleKorean ?? []).map(f => e.hangul + "|" + f.form)));
for (const key of Object.keys(words)) if (!relevant.has(key)) delete words[key];
await writeFile(`${dir}/eumhun.json`, JSON.stringify(glosses, null, 2) + "\n");
const output = { sources, characters, words };
await writeFile(`${dir}/history.json`, JSON.stringify(output, null, 2) + "\n");
console.log(Object.keys(characters).length, "character readings,", Object.keys(words).length, "word forms");
