import { test } from "node:test";
import assert from "node:assert/strict";
import { followedChannels, toChannel, type Channel } from "@/lib/channels";
import type { FeedVideo } from "@/lib/feed";
import { LANGUAGES } from "@/lib/languages";
import { updateLibrary } from "@/lib/library";
import { createYouTubeAdapter, parseIsoDuration, rejectReason } from "@/lib/sources/youtube";

function video(over: Record<string, unknown> = {}) {
  const base = {
    id: "abc123",
    snippet: {
      title: "Receta",
      channelId: "UC1",
      channelTitle: "Cocina",
      publishedAt: "2026-01-01T00:00:00Z",
      defaultAudioLanguage: "es-419",
      thumbnails: { high: { url: "https://i.ytimg.com/vi/abc123/hq.jpg" } },
      liveBroadcastContent: "none",
    },
    contentDetails: { duration: "PT45S", caption: "true" as const },
    status: { embeddable: true, privacyStatus: "public", uploadStatus: "processed" },
    player: { embedWidth: "720", embedHeight: "1280" },
  };
  return structuredClone({ ...base, ...over }) as typeof base;
}

test("parseIsoDuration", () => {
  assert.equal(parseIsoDuration("PT45S"), 45);
  assert.equal(parseIsoDuration("PT2M30S"), 150);
  assert.equal(parseIsoDuration("PT1H"), 3600);
  assert.equal(parseIsoDuration("P0D"), 0);
  assert.equal(parseIsoDuration("bogus"), null);
});

test("rejectReason accepts an eligible Spanish short", () => {
  assert.equal(rejectReason(video(), "es", false), null);
});

test("rejectReason filters ineligible videos", () => {
  assert.equal(rejectReason(video(), "en", false), "wrong language");
  assert.equal(rejectReason(video({ contentDetails: { duration: "PT3M1S", caption: "false" } }), "es", false), "too long");
  assert.equal(rejectReason(video({ player: { embedWidth: "1280", embedHeight: "720" } }), "es", false), "not vertical");
  assert.equal(
    rejectReason(video({ status: { embeddable: false, privacyStatus: "public", uploadStatus: "processed" } }), "es", false),
    "not embeddable",
  );
  const noLang = video();
  delete (noLang.snippet as { defaultAudioLanguage?: string }).defaultAudioLanguage;
  assert.equal(rejectReason(noLang, "es", false), "unknown language");
  assert.equal(rejectReason(noLang, "es", true), null);
});

test("discover searches, then filters through videos.list", async () => {
  const calls: string[] = [];
  const fetchImpl = (async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push(url.pathname);
    assert.equal((init?.headers as Record<string, string>)["X-Goog-Api-Key"], "k");
    assert.equal(url.searchParams.get("key"), null, "key must not be in the URL");
    if (url.pathname.endsWith("/search")) {
      return Response.json({ items: [{ id: { videoId: "abc123" } }, { id: { videoId: "long1" } }] });
    }
    return Response.json({
      items: [video(), video({ id: "long1", contentDetails: { duration: "PT10M", caption: "false" } })],
    });
  }) as typeof fetch;

  const adapter = createYouTubeAdapter({ apiKey: "k", fetchImpl });
  const found = await adapter.discover("es");
  assert.deepEqual(found.map((v) => v.externalId), ["abc123"]);
  assert.equal(found[0].sourceUrl, "https://www.youtube.com/shorts/abc123");
  assert.equal(found[0].hasCaptions, true);
  assert.ok(calls.filter((c) => c.endsWith("/search")).length >= 1);
});

test("refresh returns null for deleted videos", async () => {
  const fetchImpl = (async () => Response.json({ items: [video()] })) as unknown as typeof fetch;
  const adapter = createYouTubeAdapter({ apiKey: "k", fetchImpl });
  const result = await adapter.refresh(["abc123", "gone"], () => "es");
  assert.equal(result.get("abc123")?.externalId, "abc123");
  assert.equal(result.get("gone"), null);
});

const lessons: Channel = { id: `UC${"a".repeat(22)}`, handle: "lessons", language: "es", level: "intermediate", topics: [] };
const cooking: Channel = { ...lessons, id: `UC${"b".repeat(22)}`, handle: "cooking", level: "advanced", topics: ["food"] };
const closed: Channel = { ...lessons, id: `UC${"c".repeat(22)}`, handle: "closed" };

/** Serves uploads playlists and video details, and fails the test if anything searches. */
function channelApi(uploads: Record<string, string[]>, details: Record<string, ReturnType<typeof video>>, errorStatus = 404) {
  return (async (input: string | URL) => {
    const url = new URL(String(input));
    assert.ok(!url.pathname.endsWith("/search"), "must not search");
    if (url.pathname.endsWith("/playlistItems")) {
      const ids = uploads[url.searchParams.get("playlistId")!];
      if (!ids) return new Response("no", { status: errorStatus });
      return Response.json({ items: ids.map((videoId) => ({ contentDetails: { videoId } })) });
    }
    return Response.json({ items: url.searchParams.get("id")!.split(",").flatMap((id) => details[id] ?? []) });
  }) as typeof fetch;
}

const titled = (id: string, title: string, over: Record<string, unknown> = {}) => {
  const v = video({ id, ...over });
  v.snippet.title = title;
  return v;
};

test("follow reads channel uploads without searching", async () => {
  const unlabelled = titled("salsa", "Salsa");
  delete (unlabelled.snippet as { defaultAudioLanguage?: string }).defaultAudioLanguage;
  const dubbed = titled("dub", "Dubbed");
  dubbed.snippet.defaultAudioLanguage = "en";
  const fetchImpl = channelApi(
    { [`UU${"a".repeat(22)}`]: ["plain", "easy", "long"], [`UU${"b".repeat(22)}`]: ["salsa", "dub"] },
    {
      plain: titled("plain", "¿Qué te apetece?"),
      easy: titled("easy", "Spanish for beginners"),
      long: titled("long", "Podcast", { contentDetails: { duration: "PT20M", caption: "false" } }),
      salsa: unlabelled,
      dub: dubbed,
    },
  );
  const adapter = createYouTubeAdapter({ apiKey: "k", fetchImpl, channels: () => [lessons, closed, cooking] });
  const found = await adapter.follow("es");
  assert.deepEqual(
    found.map((v) => [v.externalId, v.level, v.topics]),
    [["plain", "intermediate", []], ["easy", "beginner", []], ["salsa", "advanced", ["food"]]],
  );
});

test("follow stops on errors other than a missing channel", async () => {
  const adapter = createYouTubeAdapter({ apiKey: "k", fetchImpl: channelApi({}, {}, 403), channels: () => [lessons] });
  await assert.rejects(adapter.follow("es"), /403/);
});

test("updateLibrary follows channels without a search, and trusts their level and topics", async () => {
  const fetchImpl = channelApi({ [`UU${"b".repeat(22)}`]: ["salsa"] }, { salsa: titled("salsa", "Salsa"), old: titled("old", "Old") });
  const adapter = createYouTubeAdapter({ apiKey: "k", fetchImpl, channels: () => [cooking] });
  const known = (externalId: string) =>
    ({ platform: "youtube", externalId, level: "intermediate", topics: [] }) as unknown as FeedVideo;
  const { videos, added, removed } = await updateLibrary(adapter, "es", [known("salsa"), known("old"), known("gone")], false);
  assert.deepEqual(
    videos.map((v) => [v.externalId, v.level, v.topics]),
    [["salsa", "advanced", ["food"]], ["old", "intermediate", []]],
  );
  assert.deepEqual([added, removed], [0, 1]);
});

test("channels.json is valid and has no duplicates", () => {
  const all = LANGUAGES.flatMap((l) => followedChannels(l));
  assert.equal(new Set(all.map((c) => c.id)).size, all.length);
  for (const l of LANGUAGES) assert.ok(followedChannels(l).length > 0, l);
  for (const change of [{ id: "@lessons" }, { language: "fr" }, { level: "expert" }, { level: "advanced" }, { topics: ["food"] }]) {
    assert.throws(() => toChannel({ ...lessons, ...change }), JSON.stringify(change));
  }
});
