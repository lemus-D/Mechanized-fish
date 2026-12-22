import { test } from "node:test";
import assert from "node:assert/strict";
import type { FeedVideo } from "@/lib/feed";
import { matches, parseFilters } from "@/lib/filters";
import { lessonLevel } from "@/lib/levels";

test("lessonLevel reads the level from the title, then the channel", () => {
  assert.equal(lessonLevel("Can you understand this? (A2 Spanish)", "Stories", "es"), "beginner");
  assert.equal(lessonLevel("Trabalenguas en español (Nivel intermedio)", "Mar", "es"), "intermediate");
  assert.equal(lessonLevel("Can you understand this Spanish? (Intermediate)", "Slow Spanish Stories", "es"), "intermediate");
  assert.equal(lessonLevel("Cómo pedir la carta en español", "Español Fácilito", "es"), "beginner");
  assert.equal(lessonLevel("A story #englishforbeginners", "Bright", "en"), "beginner");
  assert.equal(lessonLevel("5 ways to improve listening", "BBC Learning English", "en"), "intermediate");
});

test("lessonLevel rejects videos that aren't lessons in the language", () => {
  assert.equal(lessonLevel("Aprende inglés para principiantes", "Best Teacher", "es"), null);
  assert.equal(lessonLevel("Matcha para principiantes", "Matcha & CO", "es"), null);
  assert.equal(lessonLevel("El Intermedio volvió a hacer de las suyas", "Política", "es"), null);
  assert.equal(lessonLevel("छींक मारने को English में क्या बोले?", "English Connection", "en"), null);
});

test("matches applies topics only where native content is shown", () => {
  const v = (level: string, topics: string[]) => ({ level, topics }) as unknown as FeedVideo;
  assert.ok(matches(v("beginner", []), { level: null, topics: [] }));
  assert.ok(matches(v("beginner", []), { level: "beginner", topics: ["food"] }));
  assert.ok(matches(v("advanced", ["food", "life"]), { level: "advanced", topics: ["food"] }));
  assert.ok(!matches(v("advanced", ["travel"]), { level: null, topics: ["food"] }));
  assert.ok(!matches(v("advanced", []), { level: "beginner", topics: [] }));
});

test("parseFilters ignores bad or outdated values", () => {
  assert.deepEqual(parseFilters(null), { level: null, topics: [] });
  assert.deepEqual(parseFilters("null"), { level: null, topics: [] });
  assert.deepEqual(parseFilters('{"level":"expert","topics":["food","gone"]}'), { level: null, topics: ["food"] });
});
