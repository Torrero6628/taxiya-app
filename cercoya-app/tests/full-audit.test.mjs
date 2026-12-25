import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { authErrorText, friendlyError } from "../lib/friendly-error.ts";
import { provinceFromOsm } from "../lib/find-place.ts";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("technical English errors never reach the screen", () => {
  assert.equal(friendlyError(new TypeError("Failed to fetch"), "Нет связи"), "Нет связи");
  assert.match(authErrorText({ error_code: "weak_password" }, 422, "ru", "x"), /Пароль/);
  assert.match(authErrorText({}, 429, "es", "x"), /intentos/);
  assert.equal(authErrorText({ msg: "Database error saving new user" }, 500, "de", "Fehler"), "Fehler");
});

test("map provinces become the names of our list", () => {
  assert.equal(provinceFromOsm({ province: "Alacant / Alicante", country_code: "es" }), "Alicante");
  assert.equal(provinceFromOsm({ state: "Comunidad de Madrid", country_code: "es" }), "Madrid");
  assert.equal(provinceFromOsm({ province: "Vizcaya", country_code: "es" }), "Bizkaia");
  assert.equal(provinceFromOsm({ state: "Algarve", country_code: "pt" }), "");
});

test("the ready order button never fades out and the map can be touched", () => {
  const home = read("app/HomeGuided.tsx");
  assert.doesNotMatch(home, /ty-pop_[^\]]*infinite/);
  assert.match(home, /pointer-events-none relative z-\[700\]/);
  assert.match(home, /ty-sheet-in pointer-events-auto/);
});

test("the password reset key is read once, whatever the language", () => {
  assert.match(read("app/reset-password/page.tsx"), /\}, \[\]\); \/\/ Once only/);
});

test("the fixed home map never covers the legal links", () => {
  assert.match(read("app/components/LegalFooter.tsx"), /<footer[^>]*relative z-10/);
});

test("a new request and the current ride come before everything else for the driver", () => {
  const page = read("app/driver/page.tsx");
  assert.match(page, /openTrips\.length > 0 \? "order-\[-1\]/);
  assert.match(page, /trips\.length > 0 \? "order-\[-1\]/);
});
