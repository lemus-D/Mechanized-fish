import type { Language } from "@/lib/languages";
import type { Level } from "@/lib/levels";
import type { Topic } from "@/lib/topics";

export type Platform = "youtube";

/** A video as found at its source, ready to be stored. */
export interface VideoCandidate {
  platform: Platform;
  externalId: string;
  language: Language;
  title: string;
  creatorName: string | null;
  creatorUrl: string | null;
  sourceUrl: string;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  hasCaptions: boolean;
  publishedAt: string | null;
}

/** A newly found video, classified by how it was found. */
export interface DiscoveredVideo extends VideoCandidate {
  level: Level;
  topics: Topic[];
}

/**
 * One adapter per platform. Adding TikTok or Instagram later means writing
 * another adapter plus a matching player component; the feed is unchanged.
 */
export interface SourceAdapter {
  platform: Platform;
  /** Find new short-form videos spoken in `language`. */
  discover(language: Language): Promise<DiscoveredVideo[]>;
  /**
   * Re-check stored videos. Returns fresh metadata per ID, or null when the
   * video is gone or no longer eligible (private, not embeddable, ...).
   */
  refresh(externalIds: string[], languageOf: (id: string) => Language): Promise<Map<string, VideoCandidate | null>>;
}
