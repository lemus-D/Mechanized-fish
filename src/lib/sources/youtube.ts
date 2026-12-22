import type { Language } from "@/lib/languages";
import { lessonLevel, type Level } from "@/lib/levels";
import type { Topic } from "@/lib/topics";
import type { DiscoveredVideo, SourceAdapter, VideoCandidate } from "./types";

// Overridable for local testing against a mock server.
const API = process.env.YOUTUBE_API_BASE ?? "https://www.googleapis.com/youtube/v3";

/** YouTube Shorts can be up to 3 minutes long. */
const MAX_DURATION_SECONDS = 180;

/**
 * Search terms per spoken language. Each search costs 100 quota units (default quota: 10,000/day).
 * Terms with a topic find ordinary videos; those without find language lessons, which get a level instead.
 */
const SEARCHES: Record<Language, { q: string; topic?: Topic }[]> = {
  es: [
    { q: "receta fácil", topic: "food" },
    { q: "comida callejera", topic: "food" },
    { q: "viajes", topic: "travel" },
    { q: "humor", topic: "comedy" },
    { q: "datos curiosos", topic: "facts" },
    { q: "historia", topic: "history" },
    { q: "ciencia", topic: "science" },
    { q: "vida diaria", topic: "life" },
    { q: "consejos", topic: "life" },
    { q: "cultura", topic: "culture" },
    { q: "español para principiantes" },
    { q: "aprender español básico" },
    { q: "slow spanish comprehensible input" },
    { q: "español intermedio" },
    { q: "español para extranjeros" },
    { q: "aprende español con historias" },
  ],
  en: [
    { q: "easy recipe", topic: "food" },
    { q: "street food", topic: "food" },
    { q: "travel", topic: "travel" },
    { q: "comedy", topic: "comedy" },
    { q: "fun facts", topic: "facts" },
    { q: "history", topic: "history" },
    { q: "science", topic: "science" },
    { q: "day in my life", topic: "life" },
    { q: "life tips", topic: "life" },
    { q: "culture", topic: "culture" },
    { q: "english for beginners" },
    { q: "basic english listening practice" },
    { q: "slow easy english" },
    { q: "intermediate english listening" },
    { q: "learn english with stories" },
    { q: "english conversation practice" },
  ],
};

const REGION: Record<Language, string> = { es: "MX", en: "US" };

interface YouTubeVideo {
  id: string;
  snippet: {
    title: string;
    channelId: string;
    channelTitle: string;
    publishedAt: string;
    defaultLanguage?: string;
    defaultAudioLanguage?: string;
    thumbnails?: Record<string, { url: string; width?: number; height?: number }>;
    liveBroadcastContent?: string;
  };
  contentDetails: { duration: string; caption: "true" | "false" };
  status: { embeddable: boolean; privacyStatus: string; uploadStatus: string };
  player?: { embedWidth?: string; embedHeight?: string };
}

export interface YouTubeOptions {
  apiKey: string;
  /** Accept videos whose spoken language YouTube doesn't report. Off by default: those are often in the wrong language. */
  allowUnknownLanguage?: boolean;
  /** Search pages per query (50 results each). */
  pagesPerQuery?: number;
  fetchImpl?: typeof fetch;
}

export function parseIsoDuration(iso: string): number | null {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso);
  if (!m) return null;
  const [, d, h, min, s] = m.map((v) => (v ? Number(v) : 0));
  return d * 86400 + h * 3600 + min * 60 + s;
}

/** Why a video was rejected, or null if it's eligible for the feed. */
export function rejectReason(v: YouTubeVideo, language: Language, allowUnknownLanguage: boolean): string | null {
  if (v.status.privacyStatus !== "public") return "not public";
  if (!v.status.embeddable) return "not embeddable";
  if (v.snippet.liveBroadcastContent && v.snippet.liveBroadcastContent !== "none") return "live";
  const duration = parseIsoDuration(v.contentDetails.duration);
  if (duration === null || duration === 0 || duration > MAX_DURATION_SECONDS) return "too long";
  const w = Number(v.player?.embedWidth);
  const h = Number(v.player?.embedHeight);
  if (!w || !h || h <= w) return "not vertical";
  const spoken = (v.snippet.defaultAudioLanguage ?? "").toLowerCase();
  if (spoken) {
    if (!spoken.startsWith(language)) return "wrong language";
  } else if (!allowUnknownLanguage) {
    return "unknown language";
  }
  return null;
}

function toCandidate(v: YouTubeVideo, language: Language): VideoCandidate {
  const thumbs = v.snippet.thumbnails ?? {};
  const thumb = thumbs.maxres ?? thumbs.high ?? thumbs.medium ?? thumbs.default;
  return {
    platform: "youtube",
    externalId: v.id,
    language,
    title: v.snippet.title,
    creatorName: v.snippet.channelTitle,
    creatorUrl: `https://www.youtube.com/channel/${v.snippet.channelId}`,
    sourceUrl: `https://www.youtube.com/shorts/${v.id}`,
    thumbnailUrl: thumb?.url ?? null,
    durationSeconds: parseIsoDuration(v.contentDetails.duration),
    hasCaptions: v.contentDetails.caption === "true",
    publishedAt: v.snippet.publishedAt,
  };
}

export function createYouTubeAdapter(opts: YouTubeOptions): SourceAdapter {
  const doFetch = opts.fetchImpl ?? fetch;
  const pages = opts.pagesPerQuery ?? 1;
  const allowUnknown = opts.allowUnknownLanguage ?? false;

  async function call<T>(path: string, params: Record<string, string>): Promise<T> {
    const url = `${API}/${path}?${new URLSearchParams(params)}`;
    // Key goes in a header rather than the URL so it doesn't end up in logs.
    const res = await doFetch(url, { headers: { "X-Goog-Api-Key": opts.apiKey } });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`YouTube API ${path} failed: ${res.status} ${body.slice(0, 500)}`);
    }
    return (await res.json()) as T;
  }

  async function getVideos(ids: string[]): Promise<YouTubeVideo[]> {
    const out: YouTubeVideo[] = [];
    for (let i = 0; i < ids.length; i += 50) {
      const data = await call<{ items: YouTubeVideo[] }>("videos", {
        part: "snippet,contentDetails,status,player",
        id: ids.slice(i, i + 50).join(","),
        // With maxHeight set, the API returns embed dimensions that reflect the aspect ratio.
        maxHeight: "1280",
      });
      out.push(...data.items);
    }
    return out;
  }

  return {
    platform: "youtube",

    async discover(language) {
      const found = new Map<string, { lesson: boolean; topics: Topic[] }>();
      for (const { q, topic } of SEARCHES[language]) {
        let pageToken: string | undefined;
        for (let p = 0; p < pages; p++) {
          const data = await call<{ items: { id: { videoId?: string } }[]; nextPageToken?: string }>("search", {
            part: "id",
            type: "video",
            q: `${q} #shorts`,
            videoDuration: "short", // under 4 minutes; narrowed to 3 below
            videoEmbeddable: "true",
            relevanceLanguage: language,
            regionCode: REGION[language],
            safeSearch: "strict",
            maxResults: "50",
            ...(pageToken ? { pageToken } : {}),
          });
          for (const { id } of data.items) {
            if (!id.videoId) continue;
            const entry = found.get(id.videoId) ?? { lesson: false, topics: [] };
            if (!topic) entry.lesson = true;
            else if (!entry.topics.includes(topic)) entry.topics.push(topic);
            found.set(id.videoId, entry);
          }
          pageToken = data.nextPageToken;
          if (!pageToken) break;
        }
      }

      const videos = await getVideos([...found.keys()]);
      const reasons: Record<string, number> = {};
      const levels: Partial<Record<Level, number>> = {};
      const accepted: DiscoveredVideo[] = [];
      for (const v of videos) {
        const { lesson, topics } = found.get(v.id)!;
        const level =
          (lesson && lessonLevel(v.snippet.title, v.snippet.channelTitle, language)) || (topics.length ? "advanced" : null);
        const reason = rejectReason(v, language, allowUnknown) ?? (level ? null : "not a lesson");
        if (reason || !level) {
          reasons[reason!] = (reasons[reason!] ?? 0) + 1;
          continue;
        }
        levels[level] = (levels[level] ?? 0) + 1;
        accepted.push({ ...toCandidate(v, language), level, topics });
      }
      console.log(`[youtube:${language}] found ${found.size}, accepted ${accepted.length}`, levels, "rejected", reasons);
      return accepted;
    },

    async refresh(externalIds, languageOf) {
      const result = new Map<string, VideoCandidate | null>(externalIds.map((id) => [id, null]));
      for (const v of await getVideos(externalIds)) {
        const language = languageOf(v.id);
        // Already curated, so don't re-apply the language filter; only check it's still playable.
        if (rejectReason(v, language, true) === null) result.set(v.id, toCandidate(v, language));
      }
      return result;
    },
  };
}
