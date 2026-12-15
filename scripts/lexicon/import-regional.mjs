import { createReadStream } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

// Kaikki expands Wiktionary lb templates into sense tags. Categories and
// related words can refer to other senses, so never mine the entire record.
const grammatical = new Set(["alt-of", "alternative", "standard", "morpheme", "empty-gloss", "no-gloss", "abbreviation", "dependent", "attributive"]);
const redirect = /^North Korea( and Yanbian)?( standard)? (?:form|spelling) of ([-가-힣]+)(?:\(([\p{Unified_Ideograph}]+)\))?/u;
const legacy = new Set(["North Korea, Yanbian, or archaic", "North Korean standard"]);

// Candidates already satisfy the builder's 두음법칙 mapping. Require the
// restored ㄹ eum to have educational or name-list support in Unihan.
// KS encoding inventories alone also include readings like 異 리 and 怒 로.
function restoresRieul(entry, reading, unihan) {
  const chars = Array.from(entry.hanja);
  const base = Array.from(entry.hangul);
  const candidate = Array.from(reading);
  if (chars.length !== base.length || candidate.length !== base.length || reading === entry.hangul) return false;
  return candidate.every((syllable, i) => {
    if (syllable === base[i]) return true;
    if (!/^[라-맇]$/u.test(syllable) || !/^[나-닣아-잏]$/u.test(base[i])) return false;
    if ((syllable.charCodeAt(0) - base[i].charCodeAt(0)) % 588 !== 0) return false;
    return unihan[chars[i]]?.kHangul?.split(" ").some(value => {
      const [eum, sources] = value.split(":");
      return eum === syllable && /[EN]/.test(sources);
    });
  });
}

export async function attachUsageLabels(entries, records) {
  const unihan = JSON.parse(await readFile(new URL("../../app/data/generated/unihan-readings.json", import.meta.url), "utf8"));
  const candidates = new Map();
  for (const entry of entries) {
    const forms = [...(entry.alternateForms ?? []), ...(entry.lookupAliases ?? []).map(reading => ({ form: entry.hanja, reading }))];
    const keep = [];
    for (const form of forms) {
      if (!form.reading || (form.label && !legacy.has(form.label))) {
        keep.push(form);
        continue;
      }
      const list = candidates.get(form.reading) ?? [];
      list.push({ entry, form, labels: new Set(), matched: false });
      candidates.set(form.reading, list);
    }
    entry.alternateForms = keep;
    delete entry.lookupAliases;
  }

  let count = 0;
  for await (const record of records) {
    if (record.lang_code !== "ko") continue;
    count++;
    // A synonym's labels apply to the linked spelling only. Scope the link
    // to the exact source sense so homophones cannot inherit each other's tags.
    const senses = record.senses ?? [];
    for (const owner of [record, ...senses]) {
      for (const link of owner.synonyms ?? []) {
        const related = candidates.get(link.word);
        if (!related) continue;
        const ids = new Set((owner === record ? senses : [owner]).filter(s => s.id).map(s => "wiktionary:" + s.id));
        for (const candidate of related) {
          const { entry, form } = candidate;
          if (entry.hangul !== record.word || (link.alt && link.alt !== form.form)) continue;
          if (!entry.definitions.some(d => d.sourceIds?.some(id => ids.has(id)))) continue;
          candidate.matched = true;
          for (const tag of link.tags ?? []) candidate.labels.add(tag === "North-Korean" ? "North-Korea" : tag);
        }
      }
    }
    const matches = candidates.get(record.word);
    if (!matches) continue;
    for (const sense of record.senses ?? []) {
      if (!sense.glosses?.length || sense.tags?.includes("no-gloss")) continue;
      const target = sense.glosses.map(text => text.match(redirect)).find(Boolean);
      const scripts = (record.forms ?? []).filter(f => f.tags?.includes("hanja") &&
        (!sense.head_nr || !f.head_nr || f.head_nr === sense.head_nr)).map(f => f.form);
      const origin = record.etymology_text?.match(/^Sino-Korean word from (\p{Unified_Ideograph}+)/u)?.[1];
      if (origin && origin.length === record.word.length && !scripts.some(script => script.length === origin.length)) {
        scripts.push(origin);
      }
      if (target?.[4]) scripts.splice(0, scripts.length, target[4]);
      const scoped = matches.filter(({entry, form}) =>
        (!target || target[3] === entry.hangul) &&
        (scripts.length ? scripts.includes(form.form) || scripts.includes(entry.hanja) : !!target));
      if (!scripts.length && new Set(scoped.map(match => match.entry)).size !== 1) continue;
      for (const candidate of scoped) {
        candidate.matched = true;
        const tags = (sense.tags ?? []).filter(tag => !grammatical.has(tag));
        if (target) tags.push("North-Korea");
        if (target?.[1]) tags.push("Yanbian");
        if (target?.[2]) tags.push("standard");
        for (const tag of tags) candidate.labels.add(tag);
      }
    }
  }
  if (!count) throw Error("Missing Korean Wiktionary records");
  for (const list of candidates.values()) {
    for (const { entry, form, labels, matched } of list) {
      // A redirect written in Hangul can coexist with the same generated
      // Hanja/reading pair. Keep the spelling that appears in the redirect.
      if (form.form === entry.hanja && list.some(other => other.entry === entry &&
        other.matched && other.form.form === form.reading && other.form.form !== form.form)) continue;
      if (matched) {
        entry.alternateForms.push({ form: form.form, reading: form.reading, labels: [...labels] });
      } else if (form.form === entry.hanja) {
        if (restoresRieul(entry, form.reading, unihan)) {
          entry.alternateForms.push({ form: form.form, reading: form.reading, labels: ["North-Korea", "inferred"] });
          continue;
        }
        (entry.lookupAliases ??= []).push(form.reading);
      } else {
        entry.alternateForms.push({ form: form.form, reading: form.reading });
      }
    }
  }
}

async function* loadRecords(file) {
  for await (const line of createInterface({ input: createReadStream(file) })) {
    if (line.trim()) yield JSON.parse(line);
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const path = "app/data/generated/lexicon.json";
  const data = JSON.parse(await readFile(path, "utf8"));
  await attachUsageLabels(data.entries, loadRecords(process.argv[2] ?? "app/data/dict.jsonl"));
  await writeFile(path, JSON.stringify(data, null, 2) + "\n");
}
