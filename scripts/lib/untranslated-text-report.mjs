// A report on the existing ratchet's list, not another source scanner.
// Exact catalog keys can help a translator choose a small batch before
// taking on the lines that need new translations. The list's {…} slots
// have lost their names, so they are never called exact matches.
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const statuses = [
  "messages-all",
  "messages-some",
  "contexts-only",
  "dynamic",
  "not-in-catalog",
];

function hasMessage(catalog, text) {
  return Object.hasOwn(catalog.messages, text)
    && typeof catalog.messages[text] === "string"
    && catalog.messages[text].trim() !== "";
}

function hasContext(catalog, text) {
  return Object.hasOwn(catalog.contexts, text)
    && Object.values(catalog.contexts[text]).some((value) => typeof value === "string" && value.trim() !== "");
}

export function reportUntranslatedText(listed, catalogs, area = "") {
  const locales = Object.keys(catalogs).sort(compare);
  if (!locales.length) throw new Error("No translation catalogs.");
  // The baseline uses src-relative, slash-separated paths on every host.
  const prefix = area.replace(/^src(?:\/|$)/, "").replace(/\/+$/, "");
  const entries = [];
  for (const file of Object.keys(listed).sort(compare)) {
    if (prefix && file !== prefix && !file.startsWith(prefix + "/")) continue;
    const counts = new Map();
    for (const text of listed[file]) counts.set(text, (counts.get(text) ?? 0) + 1);
    for (const [text, occurrences] of counts) {
      const dynamic = text.includes("{…}");
      // The catalogs are keyed by the whole English sentence. Never infer a
      // key from a fragment, or mistake a different sense (context) for a
      // context-free translation.
      const messageLocales = dynamic ? [] : locales.filter((locale) => hasMessage(catalogs[locale], text));
      const contextLocales = dynamic ? [] : locales.filter((locale) => hasContext(catalogs[locale], text));
      const status = dynamic
        ? "dynamic"
        : messageLocales.length === locales.length
          ? "messages-all"
          : messageLocales.length
            ? "messages-some"
            : contextLocales.length
              ? "contexts-only"
              : "not-in-catalog";
      entries.push({ file, text, occurrences, status, messageLocales, contextLocales });
    }
  }
  entries.sort((a, b) => statuses.indexOf(a.status) - statuses.indexOf(b.status) || compare(a.file, b.file) || compare(a.text, b.text));
  const counts = Object.fromEntries(statuses.map((status) => [status, 0]));
  for (const entry of entries) counts[entry.status] += entry.occurrences;
  return {
    source: "scripts/untranslated-text.json",
    locales,
    files: new Set(entries.map(({ file }) => file)).size,
    occurrences: entries.reduce((total, entry) => total + entry.occurrences, 0),
    counts,
    entries,
  };
}
