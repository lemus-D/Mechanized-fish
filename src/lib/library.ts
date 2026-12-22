import type { FeedVideo } from "@/lib/feed";
import type { Language } from "@/lib/languages";
import type { Level } from "@/lib/levels";
import type { SourceAdapter, VideoCandidate } from "@/lib/sources/types";
import { TOPICS, type Topic } from "@/lib/topics";

/** Keeps the JSON each visitor downloads to a reasonable size. */
export const MAX_VIDEOS = 2000;

function toFeedVideo(v: VideoCandidate, level: Level, topics: Topic[]): FeedVideo {
  return {
    id: `${v.platform}:${v.externalId}`,
    platform: v.platform,
    externalId: v.externalId,
    title: v.title,
    creatorName: v.creatorName,
    creatorUrl: v.creatorUrl,
    sourceUrl: v.sourceUrl,
    thumbnailUrl: v.thumbnailUrl,
    hasCaptions: v.hasCaptions,
    level,
    topics,
  };
}

export interface LibraryUpdate {
  videos: FeedVideo[];
  added: number;
  removed: number;
}

/**
 * Combines newly discovered videos with the previously published ones.
 * Everything published is re-checked on each run, so metadata is never stale
 * and videos that were deleted or can no longer be embedded drop out.
 * Followed channels are read every time, since that costs little. Searching is optional.
 */
export async function updateLibrary(
  adapter: SourceAdapter,
  language: Language,
  previous: FeedVideo[],
  discover: boolean,
): Promise<LibraryUpdate> {
  const followed = await adapter.follow(language);
  const followedIds = new Set(followed.map((v) => v.externalId));
  const searched = discover ? await adapter.discover(language) : [];
  const found = [...followed, ...searched.filter((v) => !followedIds.has(v.externalId))];
  const foundIds = new Set(found.map((v) => v.externalId));
  const mine = previous.filter((v) => v.platform === adapter.platform);
  const recheck = mine.map((v) => v.externalId).filter((id) => !foundIds.has(id));
  const refreshed = recheck.length ? await adapter.refresh(recheck, () => language) : new Map<string, VideoCandidate | null>();
  const kept = [...refreshed.values()].filter((v): v is VideoCandidate => v !== null);

  // Videos published before levels and topics existed have neither.
  const known = new Map(mine.map((v) => [v.externalId, { level: v.level ?? "advanced", topics: v.topics ?? [] }]));
  const merged = [
    ...found.map((v) => {
      // A followed channel's level and topics were set by hand, so they replace what a search guessed.
      if (followedIds.has(v.externalId)) return toFeedVideo(v, v.level, v.topics);
      const old = known.get(v.externalId);
      // A lesson stays a lesson even if today only a topic search found it.
      const level = v.level === "advanced" && old ? old.level : v.level;
      return toFeedVideo(v, level, TOPICS.filter((t) => v.topics.includes(t) || old?.topics.includes(t)));
    }),
    ...kept.map((v) => {
      const old = known.get(v.externalId)!;
      return toFeedVideo(v, old.level, old.topics);
    }),
  ];
  return {
    videos: merged.slice(0, MAX_VIDEOS),
    added: found.filter((v) => !known.has(v.externalId)).length,
    removed: recheck.length - kept.length,
  };
}
