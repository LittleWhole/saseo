import { readFile } from "node:fs/promises";

// Check only styles actually linked by each static page, ignoring stale files.
for (const page of ["index", "search"]) {
  const html = await readFile(`.next/server/app/${page}.html`, "utf8");
  const files = new Set(html.match(/\/_next\/static\/css\/[\w.-]+\.css/g));
  const css = (await Promise.all([...files].map(file =>
    readFile(file.replace("/_next/", ".next/"), "utf8")
  ))).join("\n");
  const rules = [".theme-moon", ".theme-sun", "--canvas:", ".bg-canvas"];
  if (page === "search") rules.push(".md\\:static", ".lg\\:grid-cols-", ".md\\:grid-cols-");
  for (const rule of rules) {
    if (!css.includes(rule)) throw Error(`${page} stylesheet missing ${rule}. Check the production CSS build.`);
  }
}
