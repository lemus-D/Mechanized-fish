import { test } from "node:test";
import assert from "node:assert/strict";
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
