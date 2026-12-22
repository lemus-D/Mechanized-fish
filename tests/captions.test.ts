import { test } from "node:test";
import assert from "node:assert/strict";
import { pickTrack } from "@/lib/captions";

const toEnglish = { languageCode: "en", languageName: "English" };

test("target captions prefer an uploaded track and match regional codes", () => {
  const auto = { languageCode: "es", kind: "asr" };
  const uploaded = { languageCode: "es-419", kind: "" };
  assert.equal(pickTrack("target", "es", "en", [auto, uploaded]), uploaded);
  assert.equal(pickTrack("target", "es", "en", [auto]), auto);
});

test("native captions use an uploaded track when there is one", () => {
  const en = { languageCode: "en-US" };
  assert.equal(pickTrack("native", "es", "en", [{ languageCode: "es" }, en]), en);
});

test("native captions otherwise translate the original", () => {
  const auto = { languageCode: "es", kind: "asr" };
  assert.deepEqual(pickTrack("native", "es", "en", [auto]), { ...auto, translationLanguage: toEnglish });
});

test("falls back to language codes when the player reports no tracks", () => {
  assert.deepEqual(pickTrack("target", "es", "en", []), { languageCode: "es" });
  assert.deepEqual(pickTrack("native", "es", "en", []), { languageCode: "es", translationLanguage: toEnglish });
});
