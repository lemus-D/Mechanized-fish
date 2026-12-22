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

/** Every video in the language, in a fresh random order. */
export async function loadFeed(language: Language): Promise<FeedVideo[]> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/data/${language}.json`);
  if (!res.ok) throw new Error(`feed data: ${res.status}`);
  // A cached file from before levels existed can still be served briefly after an update.
  const { videos } = (await res.json()) as FeedFile;
  return shuffle(videos.map((v) => ({ ...v, level: v.level ?? "advanced", topics: v.topics ?? [] })));
}
