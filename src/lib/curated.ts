import curated from "@/data/curated.json";
import type { FeedVideo } from "@/lib/feed";
import { isLanguage, type Language } from "@/lib/languages";
import { LEVELS, type Level } from "@/lib/levels";
import type { Platform } from "@/lib/sources/types";
import { TOPICS, type Topic } from "@/lib/topics";

/**
 * An entry of src/data/curated.json, written by hand. TikTok and Instagram
 * restrict storing what their APIs return, so nothing here is copied from them.
 */
export interface CuratedEntry {
  url: string;
  language: string;
  level: string;
  /** Required for advanced videos. Lessons have none. */
  topics: string[];
  title: string;
  /** Account handle, without the @. */
  creator: string;
}

/** The platform and ID in a TikTok video or Instagram Reel link, or null if it's neither. */
export function parseVideoUrl(url: string): { platform: Platform; externalId: string } | null {
  const tiktok = /^https:\/\/www\.tiktok\.com\/@[\w.-]+\/video\/(\d{15,20})\/?(?:\?.*)?$/.exec(url);
  if (tiktok) return { platform: "tiktok", externalId: tiktok[1] };
  const reel = /^https:\/\/www\.instagram\.com\/(?:[\w.]+\/)?(?:reel|reels|p)\/([\w-]{5,40})\/?(?:\?.*)?$/.exec(url);
  if (reel) return { platform: "instagram", externalId: reel[1] };
  return null;
}

/** Throws on a bad entry, so a mistake in the file fails the tests rather than reaching the feed. */
export function toCuratedVideo(e: CuratedEntry): FeedVideo & { language: Language } {
  const parsed = parseVideoUrl(e.url);
  if (!parsed) throw new Error(`Not a TikTok video or Instagram Reel link: ${e.url}`);
  if (!isLanguage(e.language)) throw new Error(`Unknown language "${e.language}": ${e.url}`);
  if (!(LEVELS as readonly string[]).includes(e.level)) throw new Error(`Unknown level "${e.level}": ${e.url}`);
  const unknown = e.topics.find((t) => !(TOPICS as readonly string[]).includes(t));
  if (unknown) throw new Error(`Unknown topic "${unknown}": ${e.url}`);
  if ((e.level === "advanced") !== e.topics.length > 0) {
    throw new Error(`Advanced videos need a topic, and lessons have none: ${e.url}`);
  }
  if (!e.title.trim() || !/^[\w.-]+$/.test(e.creator)) throw new Error(`Missing title or bad creator: ${e.url}`);
  const { platform, externalId } = parsed;
  const profile = platform === "tiktok" ? "https://www.tiktok.com/@" : "https://www.instagram.com/";
  return {
    id: `${platform}:${externalId}`,
    platform,
    externalId,
    title: e.title,
    creatorName: `@${e.creator}`,
    creatorUrl: profile + e.creator,
    sourceUrl: e.url,
    thumbnailUrl: null,
    hasCaptions: false,
    level: e.level as Level,
    topics: e.topics as Topic[],
    language: e.language,
  };
}

export function curatedVideos(language: Language): FeedVideo[] {
  return (curated as CuratedEntry[]).map(toCuratedVideo).filter((v) => v.language === language);
}
