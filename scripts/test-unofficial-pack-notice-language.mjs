// Keep both notices readable in the player's language, without changing any
// of the English disclaimer or hiding the name supplied by the pack author.
import assert from "node:assert/strict";
import fs from "node:fs";
import { register } from "node:module";
import { createElement } from "react";
import { renderToReadableStream } from "react-dom/server";

register("./lib/register-alias.mjs", import.meta.url);

await import("../src/lib/i18n/de-catalog.ts");
await import("../src/lib/i18n/es-catalog.ts");
await import("../src/lib/i18n/fr-catalog.ts");
await import("../src/lib/i18n/ru-catalog.ts");
await import("../src/lib/i18n/tr-catalog.ts");
await import("../src/lib/i18n/zh-catalog.ts");
const { LocaleProvider } = await import("../src/lib/locale.tsx");
const { UnofficialPackNotice } = await import("../src/components/UnofficialPackNotice.tsx");

const heading = "Unofficial community campaign";
const lead = "Unofficial community campaign.";
const fan = "This campaign is a fan-created work and is not affiliated with, sponsored by, or endorsed by {holder}.";
const community = "This campaign is community-created content and does not ship with Open Game Master.";
const holder = "Example <Studio> & Co.";
const inspiration = "Inspired by A & B";
const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const render = async (locale, props) => {
  const element = createElement(UnofficialPackNotice, { className: "notice-test", ...props });
  const stream = await renderToReadableStream(createElement(LocaleProvider, { initialLocale: locale }, element));
  // React separates adjacent text nodes with comments when streaming HTML.
  return (await new Response(stream).text()).replace(/<!--.*?-->/g, "");
};

for (const locale of ["en", "de", "es", "fr", "ru", "tr", "zh"]) {
  const messages = locale === "en" ? null :
    JSON.parse(fs.readFileSync(new URL(`../src/lib/i18n/${locale}.json`, import.meta.url), "utf8")).messages;
  const word = (key) => {
    if (!messages) return key;
    assert.ok(Object.hasOwn(messages, key), `${locale} has no translation for "${key}"`);
    assert.notEqual(messages[key], key, `${locale} reads English: "${key}"`);
    return messages[key];
  };
  const fanBody = escape(word(fan).replace("{holder}", holder));
  const communityBody = escape(word(community));
  for (const variant of ["block", "inline"]) {
    const fanHtml = await render(locale, { rightsHolder: `  ${holder}  `, inspiredBy: inspiration, variant });
    assert.ok(fanHtml.includes(fanBody), `${locale}/${variant} loses the fan disclaimer: ${fanHtml}`);
    assert.ok(!fanHtml.includes(communityBody), fanHtml);
    assert.ok(fanHtml.includes("notice-test"), fanHtml);
    assert.ok(!fanHtml.includes(holder), "holder must be escaped, not treated as HTML");

    const originalHtml = await render(locale, { rightsHolder: "  ", variant });
    assert.ok(originalHtml.includes(communityBody), `${locale}/${variant} loses the community notice: ${originalHtml}`);
    assert.ok(!originalHtml.includes(escape(holder)), originalHtml);
    if (variant === "block") {
      assert.ok(fanHtml.includes(`>${escape(word(heading))}</p>`), fanHtml);
      assert.ok(originalHtml.includes(`>${escape(word(heading))}</p>`), originalHtml);
      assert.ok(fanHtml.includes(escape(inspiration)), fanHtml);
      assert.ok(!originalHtml.includes(escape(inspiration)), originalHtml);
    } else {
      assert.ok(fanHtml.includes(`>${escape(word(lead))} ${fanBody}</p>`), fanHtml);
      assert.ok(originalHtml.includes(`>${communityBody}</p>`), originalHtml);
      assert.ok(!fanHtml.includes(escape(inspiration)), fanHtml);
    }
  }
}

console.log("test-unofficial-pack-notice-language: 28 rendered notices in seven languages");
