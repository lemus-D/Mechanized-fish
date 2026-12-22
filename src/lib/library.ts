import type { FeedVideo } from "@/lib/feed";
import type { Language } from "@/lib/languages";
import type { SourceAdapter, VideoCandidate } from "@/lib/sources/types";

/** Keeps the JSON each visitor downloads to a reasonable size. */
export const MAX_VIDEOS = 2000;

function toFeedVideo(v: VideoCandidate): FeedVideo {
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
 */
export async function updateLibrary(
  adapter: SourceAdapter,
  language: Language,
  previous: FeedVideo[],
  discover: boolean,
): Promise<LibraryUpdate> {
  const found = discover ? await adapter.discover(language) : [];
  const foundIds = new Set(found.map((v) => v.externalId));
  const mine = previous.filter((v) => v.platform === adapter.platform);
  const recheck = mine.map((v) => v.externalId).filter((id) => !foundIds.has(id));
  const refreshed = recheck.length ? await adapter.refresh(recheck, () => language) : new Map<string, VideoCandidate | null>();
  const kept = [...refreshed.values()].filter((v): v is VideoCandidate => v !== null);

  const previousIds = new Set(mine.map((v) => v.externalId));
  return {
    videos: [...found, ...kept].slice(0, MAX_VIDEOS).map(toFeedVideo),
    added: found.filter((v) => !previousIds.has(v.externalId)).length,
    removed: recheck.length - kept.length,
  };
}
