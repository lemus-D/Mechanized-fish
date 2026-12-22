import { test } from "node:test";
import assert from "node:assert/strict";
import { curatedVideos, parseVideoUrl, toCuratedVideo, type CuratedEntry } from "@/lib/curated";
import { arrange, spread, type FeedVideo } from "@/lib/feed";
import { LANGUAGES } from "@/lib/languages";

const entry: CuratedEntry = {
  url: "https://www.tiktok.com/@some.one/video/7487215043893873942",
  language: "es", level: "beginner", topics: [], title: "Práctica", creator: "some.one",
};

test("parseVideoUrl reads TikTok video and Instagram Reel links", () => {
  assert.deepEqual(parseVideoUrl(`${entry.url}?lang=en`), { platform: "tiktok", externalId: "7487215043893873942" });
  for (const path of ["reel/DhOJvkZuoI9/", "someone/reel/DhOJvkZuoI9/", "p/DhOJvkZuoI9", "reel/DhOJvkZuoI9/?hl=es"]) {
    assert.deepEqual(parseVideoUrl(`https://www.instagram.com/${path}`), { platform: "instagram", externalId: "DhOJvkZuoI9" });
  }
  for (const url of [
    "https://www.tiktok.com/@some.one", "https://www.tiktok.com/@a/photo/7487215043893873942",
    "https://www.instagram.com/someone/", "https://evil.example/@a/video/7487215043893873942", "javascript:alert(1)",
  ]) {
    assert.equal(parseVideoUrl(url), null, url);
  }
});

test("toCuratedVideo builds a feed video and rejects mistakes", () => {
  const v = toCuratedVideo(entry);
  assert.equal(v.id, "tiktok:7487215043893873942");
  assert.equal(v.creatorUrl, "https://www.tiktok.com/@some.one");
  const bad: Partial<CuratedEntry>[] = [
    { url: "https://example.com" }, { language: "fr" }, { level: "expert" }, { topics: ["food"] },
    { level: "advanced" }, { level: "advanced", topics: ["nope"] }, { title: " " }, { creator: "@some.one" },
  ];
  for (const change of bad) assert.throws(() => toCuratedVideo({ ...entry, ...change }), JSON.stringify(change));
});

test("curated.json is valid, has no duplicates, and covers both platforms in every language", () => {
  const all = LANGUAGES.flatMap((l) => curatedVideos(l));
  assert.equal(new Set(all.map((v) => v.id)).size, all.length);
  for (const l of LANGUAGES) {
    const platforms = new Set(curatedVideos(l).map((v) => v.platform));
    assert.deepEqual([...platforms].sort(), ["instagram", "tiktok"], l);
  }
});

test("spread places the short list evenly and keeps everything", () => {
  assert.deepEqual(spread([1, 2, 3, 4, 5, 6, 7], ["a", "b"] as never[], 4), [1, 2, 3, "a", 4, 5, 6, "b", 7]);
  assert.deepEqual(spread([1], ["a", "b"] as never[], 4), [1, "a", "b"]);
  assert.deepEqual(spread([], [1, 2]), [1, 2]);
});

test("arrange keeps the spacing whatever was filtered out", () => {
  const v = (platform: string, id: number) => ({ platform, id: `${platform}${id}` }) as unknown as FeedVideo;
  const mixed = [v("tiktok", 1), v("instagram", 1), v("youtube", 1), v("youtube", 2), v("youtube", 3), v("youtube", 4)];
  assert.deepEqual(arrange(mixed).map((x) => x.id), ["youtube1", "youtube2", "youtube3", "tiktok1", "youtube4", "instagram1"]);
});
