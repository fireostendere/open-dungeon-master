// The report is diagnostic only. These fixtures check its classification,
// not any count from the real, changing untranslated-text baseline.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { reportUntranslatedText } from "./lib/untranslated-text-report.mjs";

const listed = {
  "app/admin/Panel.tsx": ["Save", "Save", "Stop", "Shield", "Meet {…}", "New sentence", "Empty"],
  "app/admin-tools/Page.tsx": ["Save"],
  "app/campaigns/Panel.tsx": ["Save"],
};
const catalogs = {
  ru: {
    messages: { Save: "Сохранить", Stop: "Остановить", "Meet {…}": "Встреча {…}", Empty: "" },
    contexts: { Shield: { item: "Щит" }, Stop: { combat: "Стоп" } },
  },
  fr: {
    messages: { Save: "Enregistrer", "Meet {…}": "Rencontrer {…}" },
    contexts: { Shield: { item: "Bouclier" } },
  },
};

const before = JSON.stringify({ listed, catalogs });
const report = reportUntranslatedText(listed, catalogs, "src/app/admin/");
assert.deepEqual(report.locales, ["fr", "ru"]);
assert.equal(report.files, 1, "an area never includes a sibling directory starting with its name");
assert.equal(report.occurrences, 7, "every repeated occurrence is counted");
assert.deepEqual(report.counts, {
  "messages-all": 2,
  "messages-some": 1,
  "contexts-only": 1,
  dynamic: 1,
  "not-in-catalog": 2,
});
assert.equal(report.entries.length, 6, "repeats of the same text in a file share a record");
const byText = Object.fromEntries(report.entries.map((entry) => [entry.text, entry]));
assert.deepEqual(byText.Save, {
  file: "app/admin/Panel.tsx",
  text: "Save",
  occurrences: 2,
  status: "messages-all",
  messageLocales: ["fr", "ru"],
  contextLocales: [],
});
assert.deepEqual(byText.Stop.messageLocales, ["ru"]);
assert.deepEqual(byText.Stop.contextLocales, ["ru"]);
assert.deepEqual(byText.Shield.messageLocales, []);
assert.deepEqual(byText.Shield.contextLocales, ["fr", "ru"]);
assert.deepEqual(byText["Meet {…}"].messageLocales, [], "even a literal slot marker in a catalog is not a safe key");
assert.equal(byText.Empty.status, "not-in-catalog", "a blank translation is not usable");
assert.equal(reportUntranslatedText(listed, catalogs).occurrences, 9);
assert.equal(reportUntranslatedText(listed, catalogs, "app/admin/Panel.tsx").occurrences, 7);
assert.equal(reportUntranslatedText(listed, catalogs, "missing").occurrences, 0);
assert.equal(JSON.stringify({ listed, catalogs }), before, "the report never writes to its inputs");
assert.throws(() => reportUntranslatedText(listed, {}), /No translation catalogs/);
const reordered = Object.fromEntries(Object.entries(listed).reverse().map(([file, texts]) => [file, [...texts].reverse()]));
const reorderedCatalogs = Object.fromEntries(Object.entries(catalogs).reverse());
assert.equal(
  JSON.stringify(reportUntranslatedText(listed, catalogs)),
  JSON.stringify(reportUntranslatedText(reordered, reorderedCatalogs)),
  "the report is deterministic regardless of input order",
);

// Exercise the actual command against the real baseline. Its totals may
// shrink over time; only their correspondence to that list is invariant.
const baselineUrl = new URL("./untranslated-text.json", import.meta.url);
const beforeCli = fs.readFileSync(baselineUrl, "utf8");
const script = fileURLToPath(new URL("./report-untranslated-text.mjs", import.meta.url));
const run = () => execFileSync(process.execPath, [script, "--json"], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
const output = run();
assert.equal(run(), output);
const actual = JSON.parse(output);
const texts = JSON.parse(beforeCli).texts;
assert.equal(actual.occurrences, Object.values(texts).flat().length);
assert.equal(actual.files, Object.keys(texts).length);
assert.equal(actual.occurrences, Object.values(actual.counts).reduce((sum, count) => sum + count, 0));
assert.equal(fs.readFileSync(baselineUrl, "utf8"), beforeCli);
console.log("test-untranslated-text-report: passed");
