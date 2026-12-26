import test from "node:test";
import assert from "node:assert/strict";
import { getLegalPublication, legalCopy } from "../lib/legal-copy.ts";
import { adminSupportCopy } from "../lib/admin-support-copy.ts";

const completeEnv = {
  TAXIYA_LEGAL_ENTITY_NAME: "Example test operator",
  TAXIYA_LEGAL_NIF: "test",
  TAXIYA_LEGAL_ADDRESS: "test",
  TAXIYA_LEGAL_EMAIL: "qa@example.invalid",
  TAXIYA_TERMS_VERSION: "1",
  TAXIYA_PRIVACY_POLICY_VERSION: "2",
  TAXIYA_LEGAL_REVIEW_APPROVED: "true",
};

for (const language of ["es", "en", "fr", "ru"]) {
  test(`legal and support navigation content is complete in ${language}`, () => {
    const locale = legalCopy[language];
    assert.ok(locale.footer.support && locale.footer.privacy && locale.footer.terms && locale.footer.label);
    assert.ok(locale.pendingTitle && locale.pendingEnd);
    for (const kind of ["terms", "privacy"]) {
      const doc = locale[kind];
      assert.ok(doc.title && doc.pending && doc.intro && doc.outro);
      assert.equal(doc.clauses.length, legalCopy.es[kind].clauses.length);
      for (const [heading, paragraph] of doc.clauses) {
        assert.ok(heading.trim() && paragraph.trim());
        assert.ok(!paragraph.includes("\\n"), "visible escaped newline");
      }
      assert.equal(doc.clauses.filter(([, text]) => text.includes("{email}")).length, 1);
    }
    const terms = locale.terms.clauses.map(([, text]) => text).join(" ");
    assert.match(terms, /5\s*%/);
    assert.doesNotMatch(terms, /5 EUR/); // no cancellation fee is charged
  });
}

test("legal publication is blocked if review or operator details are missing", () => {
  for (const kind of ["terms", "privacy"]) {
    assert.equal(getLegalPublication(kind, {}), null);
    assert.equal(getLegalPublication(kind, { ...completeEnv, TAXIYA_LEGAL_REVIEW_APPROVED: "false" }), null);
    assert.equal(getLegalPublication(kind, { ...completeEnv, TAXIYA_LEGAL_EMAIL: " " }), null);
    assert.equal(getLegalPublication(kind, { ...completeEnv, TAXIYA_LEGAL_NIF: undefined }), null);
    assert.equal(getLegalPublication(kind, { ...completeEnv, TAXIYA_LEGAL_REVIEW_APPROVED: undefined }), null);
  }
  assert.equal(getLegalPublication("terms", { ...completeEnv, TAXIYA_TERMS_VERSION: "" }), null);
  assert.equal(getLegalPublication("privacy", { ...completeEnv, TAXIYA_PRIVACY_POLICY_VERSION: "" }), null);
});

test("approved legal publication returns only public operator information and the document version", () => {
  assert.deepEqual(getLegalPublication("terms", { ...completeEnv, SECRET_KEY: "not-public" }), {
    entity: "Example test operator", nif: "test", address: "test", email: "qa@example.invalid", version: "1",
  });
  assert.equal(getLegalPublication("privacy", completeEnv)?.version, "2");
});

for (const language of ["es", "en", "fr", "ru"]) {
  test(`administration support statuses, categories and errors in ${language}`, () => {
    const locale = adminSupportCopy[language];
    for (const group of ["roles", "categories", "statuses", "errors"]) {
      assert.deepEqual(Object.keys(locale[group]), Object.keys(adminSupportCopy.es[group]));
      assert.ok(Object.values(locale[group]).every(value => value.trim()));
    }
    assert.ok(locale.dateLocale && locale.title && locale.save && locale.denied);
  });
}
