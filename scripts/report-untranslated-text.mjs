// Read-only prioritization of the untranslated-text ratchet's existing list.
// The report matches exact, context-free keys across interface catalogs.
// Candidates still need human review of their meaning and sentence boundary.
// It reports the committed baseline, not a fresh scan; run the existing
// test-untranslated-text.mjs to check that list against the working tree.
//
//   node scripts/report-untranslated-text.mjs
//   node scripts/report-untranslated-text.mjs --area app/campaigns --json
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { reportUntranslatedText } from "./lib/untranslated-text-report.mjs";

const { values } = parseArgs({ options: {
  area: { type: "string", default: "" },
  json: { type: "boolean", default: false },
  help: { type: "boolean", default: false },
} });
if (values.help) {
  console.log("Usage: node scripts/report-untranslated-text.mjs [--area src-relative-path] [--json]");
  process.exit(0);
}
const catalogDir = path.join(import.meta.dirname, "..", "src", "lib", "i18n");
const catalogs = Object.fromEntries(fs.readdirSync(catalogDir)
  .filter((name) => /^[a-z]{2}(?:-[a-zA-Z0-9]+)*\.json$/.test(name))
  .map((name) => [name.slice(0, -5), JSON.parse(fs.readFileSync(path.join(catalogDir, name), "utf8"))]));
const baseline = JSON.parse(fs.readFileSync(new URL("./untranslated-text.json", import.meta.url), "utf8"));
const report = reportUntranslatedText(baseline.texts, catalogs, values.area);
if (values.json) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Known untranslated occurrences in the baseline: ${report.occurrences} in ${report.files} files (${report.locales.join(", ")})`);
  console.log(`  Exact message key in every catalog: ${report.counts["messages-all"]}`);
  console.log(`  Exact message key in some catalogs: ${report.counts["messages-some"]}`);
  console.log(`  Context key only: ${report.counts["contexts-only"]}`);
  console.log(`  Dynamic text (needs placeholder review): ${report.counts.dynamic}`);
  console.log(`  No exact message or context key: ${report.counts["not-in-catalog"]}`);
  console.log("\nCandidates with an exact message key in every catalog (review the sentence and meaning before wrapping):");
  for (const { file, text, occurrences, status } of report.entries) {
    if (status === "messages-all") console.log(`  src/${file}: ${JSON.stringify(text)}${occurrences > 1 ? ` (×${occurrences})` : ""}`);
  }
  console.log("All candidates, including per-language key presence: --json");
}
