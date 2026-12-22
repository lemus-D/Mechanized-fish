import { getPool } from "@/lib/db";
import type { Language } from "@/lib/languages";
import type { Platform } from "@/lib/sources/types";

export interface FeedVideo {
  id: string;
  platform: Platform;
  externalId: string;
  title: string;
  creatorName: string | null;
  creatorUrl: string | null;
  sourceUrl: string;
  thumbnailUrl: string | null;
  hasCaptions: boolean;
}

export interface FeedPage {
  videos: FeedVideo[];
  nextOffset: number | null;
}

/**
 * A shuffled feed that pages without repeats: each session picks a seed and
 * videos are ordered by hash(id + seed).
 */
export async function getFeedPage(language: Language, seed: string, offset: number, limit: number): Promise<FeedPage> {
  const { rows } = await getPool().query(
    `SELECT id::text, platform, external_id, title, creator_name, creator_url, source_url, thumbnail_url, has_captions
     FROM videos
     WHERE language = $1 AND is_active
     ORDER BY md5(id::text || $2), id
     OFFSET $3 LIMIT $4`,
    [language, seed, offset, limit + 1],
  );
  const hasMore = rows.length > limit;
  return {
    videos: rows.slice(0, limit).map((r) => ({
      id: r.id,
      platform: r.platform,
      externalId: r.external_id,
      title: r.title,
      creatorName: r.creator_name,
      creatorUrl: r.creator_url,
      sourceUrl: r.source_url,
      thumbnailUrl: r.thumbnail_url,
      hasCaptions: r.has_captions,
    })),
    nextOffset: hasMore ? offset + limit : null,
  };
}
