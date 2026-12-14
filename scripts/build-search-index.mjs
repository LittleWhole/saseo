import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import createJiti from "jiti";

const load = createJiti(fileURLToPath(import.meta.url));
const { buildSnapshot } = load("../app/api/search/search.ts");
const snapshot = await buildSnapshot();
await writeFile("app/data/generated/search-index.json", JSON.stringify(snapshot));
console.log(`Indexed ${snapshot.entries.length} dictionary entries`);
