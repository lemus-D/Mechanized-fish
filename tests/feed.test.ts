import { test } from "node:test";
import assert from "node:assert/strict";
import { shuffle, type FeedVideo } from "@/lib/feed";
import { updateLibrary } from "@/lib/library";
import type { SourceAdapter, VideoCandidate } from "@/lib/sources/types";

function candidate(id: string, title = id): VideoCandidate {
  return {
    platform: "youtube", externalId: id, language: "es", title, creatorName: null, creatorUrl: null,
    sourceUrl: `https://www.youtube.com/shorts/${id}`, thumbnailUrl: null, durationSeconds: 30,
    hasCaptions: false, publishedAt: null,
  };
}

function published(id: string): FeedVideo {
  return {
    id: `youtube:${id}`, platform: "youtube", externalId: id, title: `old ${id}`, creatorName: null,
    creatorUrl: null, sourceUrl: "", thumbnailUrl: null, hasCaptions: false,
    level: "beginner", topics: ["food"],
  };
}

function adapter(found: string[], alive: string[]) {
  const calls = { discover: 0, refreshed: [] as string[] };
  const source: SourceAdapter = {
    platform: "youtube",
    async follow() {
      return [];
    },
    async discover() {
      calls.discover++;
      return found.map((id) => ({ ...candidate(id), level: "advanced" as const, topics: ["travel" as const] }));
    },
    async refresh(ids) {
      calls.refreshed.push(...ids);
      return new Map(ids.map((id) => [id, alive.includes(id) ? candidate(id, `fresh ${id}`) : null]));
    },
  };
  return { source, calls };
}

test("shuffle keeps every item exactly once and doesn't modify its input", () => {
  const input = Array.from({ length: 50 }, (_, i) => i);
  const out = shuffle(input);
  assert.deepEqual([...out].sort((a, b) => a - b), input);
  assert.equal(input[0], 0);
  assert.notDeepEqual(shuffle(input, () => 0), input);
});

test("updateLibrary merges new videos, refreshes known ones and drops dead ones", async () => {
  const { source, calls } = adapter(["new", "both"], ["kept"]);
  const res = await updateLibrary(source, "es", ["both", "kept", "dead"].map(published), true);
  assert.deepEqual(res.videos.map((v) => v.externalId), ["new", "both", "kept"]);
  assert.equal(res.videos[2].title, "fresh kept");
  assert.deepEqual(res.videos.map((v) => [v.level, v.topics]), [
    ["advanced", ["travel"]],
    ["beginner", ["food", "travel"]], // keeps its level, gains a topic
    ["beginner", ["food"]],
  ]);
  assert.deepEqual(calls.refreshed, ["kept", "dead"]); // "both" was just fetched
  assert.equal(res.added, 1);
  assert.equal(res.removed, 1);
});

test("updateLibrary without discovery only re-checks known videos", async () => {
  const { source, calls } = adapter(["new"], ["kept"]);
  const res = await updateLibrary(source, "es", [published("kept")], false);
  assert.equal(calls.discover, 0);
  assert.deepEqual(res.videos.map((v) => v.externalId), ["kept"]);
});
