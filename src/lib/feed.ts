import { curatedVideos } from "@/lib/curated";
import type { Language } from "@/lib/languages";
import type { Level } from "@/lib/levels";
import type { Platform } from "@/lib/sources/types";
import type { Topic } from "@/lib/topics";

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
  level: Level;
  topics: Topic[];
}

/** Contents of public/data/<language>.json, written by the ingest script. */
export interface FeedFile {
  generatedAt: string;
  videos: FeedVideo[];
}

/** Fisher-Yates shuffle into a new array. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** One in this many videos is a curated one, for as long as they last. */
const CURATED_EVERY = 4;

/** Spreads `few` evenly through `many`, so a short list isn't lost in a long one. */
export function spread<T>(many: readonly T[], few: readonly T[], every = CURATED_EVERY): T[] {
  const out: T[] = [];
  let m = 0;
  let f = 0;
  while (m < many.length || f < few.length) {
    const useFew = f < few.length && (m >= many.length || out.length % every === every - 1);
    out.push(useFew ? few[f++] : many[m++]);
  }
  return out;
}

/** Puts videos in feed order, after filtering. Otherwise keeps the order they're in. */
export function arrange(videos: readonly FeedVideo[]): FeedVideo[] {
  return spread(
    videos.filter((v) => v.platform === "youtube"),
    videos.filter((v) => v.platform !== "youtube"),
  );
}

/** Every video in the language, in a fresh random order. */
export async function loadFeed(language: Language): Promise<FeedVideo[]> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/data/${language}.json`);
  if (!res.ok) throw new Error(`feed data: ${res.status}`);
  // A cached file from before levels existed can still be served briefly after an update.
  const { videos } = (await res.json()) as FeedFile;
  const ingested = videos.map((v) => ({ ...v, level: v.level ?? "advanced", topics: v.topics ?? [] }));
  return shuffle([...ingested, ...curatedVideos(language)]);
}
