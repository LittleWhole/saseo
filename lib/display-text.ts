// Preserve original example sentences and historical Hangul letters (e.g. araea).
export function displayText(value: string) {
  return value
    .replace(/([0-9])[·・‧∙⋅](?=[0-9])/gu, "$1.")
    .replace(/[·・‧∙⋅]/gu, "–");
}
