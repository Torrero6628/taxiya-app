import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { TAXIYA_LANGUAGES, TAXIYA_LOCALES, isTaxiyaLanguage, pick } from "../lib/languages.ts";
import { PUSH_MESSAGES, pushLanguage } from "../lib/push.ts";
import { legalCopy } from "../lib/legal-copy.ts";

test("TAXIYA speaks seven languages", () => {
  assert.deepEqual([...TAXIYA_LANGUAGES], ["es", "en", "ru", "fr", "de", "it", "zh"]);
  for (const code of TAXIYA_LANGUAGES) assert.ok(TAXIYA_LOCALES[code], code);
  assert.equal(isTaxiyaLanguage("de"), true);
  assert.equal(isTaxiyaLanguage("xx"), false);
  assert.equal(pick("zh", { es: "a", en: "b", ru: "c", fr: "d", de: "e", it: "f", zh: "g" }), "g");
});

test("every push message exists in every language", () => {
  for (const [kind, byLanguage] of Object.entries(PUSH_MESSAGES)) {
    for (const code of TAXIYA_LANGUAGES) assert.ok(byLanguage[code]?.title && byLanguage[code]?.body, kind + " " + code);
  }
  assert.equal(pushLanguage("it"), "it");
  assert.equal(pushLanguage("xx"), "es");
});

test("legal pages exist in every language", () => {
  for (const code of TAXIYA_LANGUAGES) assert.ok(legalCopy[code], code);
});

test("no page still hard-codes only the first four languages", () => {
  for (const file of ["app/page.tsx", "app/driver/page.tsx", "app/trips/page.tsx", "app/driver/documents/page.tsx", "app/login/page.tsx"]) {
    const source = readFileSync(new URL("../" + file, import.meta.url), "utf8");
    assert.doesNotMatch(source, /language === "ru" \?/, file);
    assert.doesNotMatch(source, /\["es", "en", "ru", "fr"\]/, file);
  }
});
