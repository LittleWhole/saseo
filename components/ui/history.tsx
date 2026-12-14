"use client";

import { useState } from "react";
import type { MiddleKoreanForm } from "@/app/search/helpers";
import history from "@/app/data/generated/history.json";

type Readings = Record<string, Record<string, string>>;
const characters: Record<string, Readings> = history.characters;
const citations: Record<string, (string | number)[][]> = history.words;
const sources = Object.entries(history.sources).sort((a, b) => a[1] - b[1]);
const sourceLinks: Record<string, string> = {
  "Hunminjeongeum Eonhae": "https://ko.wikisource.org/wiki/훈민정음언해",
  "Hunmong Jahoe (Wikisource)": "https://ko.wikisource.org/wiki/훈몽자회",
};
const historical = "middle-korean-text text-lg leading-snug text-stone-100";
const cell = "border-b border-stone-800 px-1 py-1.5 sm:px-2";
const years: Record<string, number> = {
  "Seokbo Sangjeol": 1447, "Yongbi Eocheon'ga": 1447, "Beonyeok Nogeoldae": 1517,
  ...history.sources,
};

type Props = { hanja: string; hangul: string; forms: MiddleKoreanForm[] };
type Picked = { source: string; form: string; yale: string };

export default function History({ hanja, hangul, forms }: Props) {
  const chars = Array.from(hanja);
  const composable = /^\p{Unified_Ideograph}+$/u.test(hanja) && /^[가-힣]+$/.test(hangul) && chars.length === hangul.length;
  const columns = composable ? chars.map((char, i) => characters[char + hangul[i]] ?? {}) : [];
  const rows = sources.filter(([source]) => columns.some(col => col[source]));
  const complete = rows.find(([source]) => columns.every(col => col[source]));
  const [choices, setChoices] = useState<Record<number, Picked>>({});
  const selected = columns.map((col, i) => {
    if (choices[i]) return choices[i];
    const source = complete?.[0] ?? rows.find(([name]) => col[name])?.[0];
    if (!source) return null;
    const [form, yale] = Object.entries(col[source])[0];
    return { source, form, yale };
  });
  const full = selected.length > 1 && selected.every(value => value !== null);
  const words = forms.flatMap(({ form, yale, source }) => {
    const refs = !composable ? citations[hangul + "|" + form] : undefined;
    if (refs) return refs.map(([name, year]) => ({ form, yale, name, year }));
    // Older builds store synthesized compounds as if they were word forms.
    if (composable) return [];
    return (source ?? ["Wiktionary"]).filter(name => !name.includes(" + "))
      .map(name => ({ form, yale, name, year: years[name] ?? "—" }));
  });
  if (!rows.length && !words.length) return null;

  return (
    <section className="col-span-full min-w-0 border-t border-stone-800 pt-3 text-sm text-stone-300">
      <h3 className="mb-2 font-semibold text-emerald-300">Middle Korean</h3>
      {words.length > 0 && (
        <table className="mb-2 w-full text-left [overflow-wrap:anywhere]">
          <thead className="text-stone-400"><tr><th>Word source</th><th>Year</th><th>Form</th><th>Yale</th></tr></thead>
          <tbody>{words.map(({ name, year, form, yale }) => (
            <tr key={`${name}:${year}:${form}:${yale}`}>
              <td className="py-1 pr-2">{name}</td><td className="pr-2">{year}</td>
              <td lang="okm" className={historical}>{form}</td><td>{yale || "—"}</td>
            </tr>
          ))}</tbody>
        </table>
      )}
      {rows.length > 0 && (
        <>
          <div className="overflow-x-auto" role="region" aria-label="Scrollable source comparison" tabIndex={0}>
            <table className="w-full text-left" aria-label="Historical character readings">
              <thead className="text-stone-400"><tr>
                <th className={cell}>Source</th><th className={cell}>Year</th>
                {chars.map((char, i) => <th key={i} className={cell + " whitespace-nowrap text-center text-sm"}>{char} ({hangul[i]})</th>)}
              </tr></thead>
              <tbody>{rows.map(([source, year]) => (
                <tr key={source}>
                  <th scope="row" className={cell + " min-w-20 font-medium"}>
                    {sourceLinks[source] ? <a className="underline decoration-stone-600 underline-offset-2" href={sourceLinks[source]} target="_blank" rel="noreferrer">{source}</a> : source}
                  </th>
                  <td className={cell + " tabular-nums text-stone-400"}>{year}</td>
                  {columns.map((col, i) => (
                    <td key={i} className={cell + " text-center"}>
                      {!col[source] ? <span className="text-stone-500">—</span> :
                        Object.entries(col[source]).map(([form, yale]) => (
                          <button key={form} type="button"
                            aria-pressed={selected[i]?.source === source && selected[i]?.form === form}
                            onClick={() => setChoices(prev => ({ ...prev, [i]: { form, source, yale } }))}
                            className="relative min-h-10 min-w-11 rounded-md border border-transparent px-1 py-1 sm:min-w-14 sm:px-2 hover:border-emerald-300/50 aria-pressed:border-emerald-300 aria-pressed:font-bold aria-pressed:bg-emerald-300/10">
                            <span lang="okm" className={historical}>{form}</span>
                            {yale && <span className="block text-stone-400">{yale}</span>}
                            <span className="sr-only"> {chars[i]}, {source}, {year}</span>
                          </button>
                        ))}
                    </td>
                  ))}
                </tr>
              ))}</tbody>
            </table>
          </div>
          {full && (
            <div role="status" className="mt-2 flex flex-wrap items-center gap-2">
              <strong className="text-emerald-300">{new Set(selected.map(s => s.source)).size > 1 ? "Mixed-source combination" : "Combined reading"}</strong>
              <span lang="okm" className={historical}>{selected.map(s => s.form).join("")}</span>
              {selected.every(s => s.yale) && <span>{selected.map(s => s.yale).join("-")}</span>}
              {Object.keys(choices).length > 0 && <button type="button" className="underline" onClick={() => setChoices({})}>Reset</button>}
            </div>
          )}
          <p className="mt-1 text-stone-400">{full ? "Select one reading per character. Combinations are inferred and do not establish historical word use." : "A dash marks a missing character reading."}</p>
        </>
      )}
    </section>
  );
}
