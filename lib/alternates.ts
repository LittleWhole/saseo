import type { AlternateForm } from "@/app/search/helpers";
import variants from "../app/data/generated/variants.json";
import regional from "../app/data/generated/north-korean.json";

const northern = new Set(regional);
const pairs: Record<string, string[]> = variants.pairs;
const variantNames: Record<string, string> = {
  kZVariant: "Glyph variant",
  kSimplifiedVariant: "Simplified character",
  kTraditionalVariant: "Traditional character",
  kJapaneseNewVariant: "Japanese shinjitai",
  kJapaneseOldVariant: "Japanese kyūjitai",
  kSemanticVariant: "Semantic variant",
  kSpecializedSemanticVariant: "Variant in specific senses",
};

function characterChanges(base: string, alternate: string) {
  const chars = Array.from(base);
  const other = Array.from(alternate);
  if (chars.length !== other.length) return [];
  return chars.flatMap((from, i) => {
    const to = other[i];
    if (from === to || !/^\p{Unified_Ideograph}{2}$/u.test(from + to)) return [];
    const fields = pairs[from + to] ?? [];
    const field = Object.keys(variantNames).find(key => fields.includes(key));
    return [`${from} → ${to}${field ? " · " + variantNames[field] : " · Different Hanja"}`];
  });
}

export function displayAlternates(forms: AlternateForm[], hanjaForms: string[], hanja: string, hangul: string) {
  const result = new Map<string, { form: string; reading: string; labels: string[]; query: string }>();
  for (const item of [...forms, ...hanjaForms.map((form): AlternateForm => ({ form, reading: hangul }))]) {
    const form = item.form.trim().normalize("NFC");
    const mixed = /\p{Unified_Ideograph}/u.test(form);
    const reading = item.reading?.trim().normalize("NFC") || (mixed ? hangul : form);
    if (!form || (form === hanja && reading === hangul)) continue;
    const key = form + "\0" + reading;
    const existing = result.get(key);
    const labels = new Set(existing?.labels);
    const changes = characterChanges(hanja, form);
    if (northern.has(hangul + "|" + reading)) labels.add("North Korean standard");
    if (item.label && !["Alternative form", "North Korea, Yanbian, or archaic"].includes(item.label)) labels.add(item.label);
    for (const change of changes) labels.add(change);
    if (reading !== hangul) {
      if (form === hanja) {
        labels.add(northern.has(hangul + "|" + reading) ? "Alternate reading" : "Possible reading");
      } else if (!mixed) labels.add("Hangul variant");
    }
    if (!labels.size) labels.add(mixed ? "Alternate Hanja spelling" : "Alternate spelling");
    // A changed character disambiguates homophones. Same-script variants
    // must instead link to their distinct reading.
    result.set(key, { form, reading, labels: [...labels], query: form === hanja ? reading : form });
  }
  return [...result.values()];
}
