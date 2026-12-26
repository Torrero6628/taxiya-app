import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { TAXIYA_LANGUAGES, TAXIYA_LOCALES, isTaxiyaLanguage, languageOfPhone, pick } from "../lib/languages.ts";
import { PUSH_MESSAGES, pushLanguage } from "../lib/push.ts";
import { legalCopy } from "../lib/legal-copy.ts";

test("TAXIYA speaks nine languages", () => {
  assert.deepEqual([...TAXIYA_LANGUAGES], ["es", "en", "ru", "fr", "de", "it", "nl", "no", "zh"]);
  for (const code of TAXIYA_LANGUAGES) assert.ok(TAXIYA_LOCALES[code], code);
  assert.equal(isTaxiyaLanguage("de"), true);
  assert.equal(isTaxiyaLanguage("xx"), false);
  assert.equal(pick("zh", { es: "a", en: "b", ru: "c", fr: "d", de: "e", it: "f", zh: "g", nl: "h", no: "i" }), "g");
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

test("first visit follows the phone language", () => {
  assert.equal(languageOfPhone(["nb-NO", "en"]), "no");
  assert.equal(languageOfPhone(["nn"]), "no");
  assert.equal(languageOfPhone(["nl-BE"]), "nl");
  assert.equal(languageOfPhone(["ca-ES", "en"]), "es");
  assert.equal(languageOfPhone(["pl-PL", "de"]), "de");
  assert.equal(languageOfPhone(["pl-PL"]), "en");
  assert.equal(languageOfPhone([undefined]), "es");
});
