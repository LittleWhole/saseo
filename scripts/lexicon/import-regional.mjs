import { createReadStream } from "node:fs";
import { writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";

const redirects = new Set();
const input = createReadStream(process.argv[2] ?? "app/data/dict.jsonl");
for await (const line of createInterface({ input })) {
  if (!line.includes("North Korea standard")) continue;
  const entry = JSON.parse(line);
  if (entry.lang_code !== "ko") continue;
  for (const sense of entry.senses ?? []) {
    for (const gloss of sense.glosses ?? []) {
      const target = gloss.match(/^North Korea standard (?:form|spelling) of ([-가-힣]+)/u)?.[1];
      if (target) redirects.add(target + "|" + entry.word);
    }
  }
}
if (!redirects.size) throw Error("No regional forms found. Fetch the Git LFS dictionary.");
await writeFile("app/data/generated/north-korean.json", JSON.stringify([...redirects].sort(), null, 2) + "\n");
