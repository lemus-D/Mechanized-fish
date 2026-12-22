import channels from "@/data/channels.json";
import { isLanguage, type Language } from "@/lib/languages";
import { LEVELS, type Level } from "@/lib/levels";
import { TOPICS, type Topic } from "@/lib/topics";

/** An entry of src/data/channels.json: a YouTube channel picked by hand. */
export interface ChannelEntry {
  /** Channel ID, starting with "UC". */
  id: string;
  /** Only for people reading the file. Handles can change, IDs can't. */
  handle: string;
  /** Language spoken in its videos. */
  language: string;
  /** Used for every video, unless a lesson's title states its own level. */
  level: string;
  /** Required for advanced channels. Lessons have none. */
  topics: string[];
}

export interface Channel extends ChannelEntry {
  language: Language;
  level: Level;
  topics: Topic[];
}

/** Throws on a bad entry, so a mistake in the file fails the tests rather than the daily run. */
export function toChannel(e: ChannelEntry): Channel {
  if (!/^UC[\w-]{22}$/.test(e.id)) throw new Error(`Not a channel ID: ${e.id} (${e.handle})`);
  if (!isLanguage(e.language)) throw new Error(`Unknown language "${e.language}": ${e.handle}`);
  if (!(LEVELS as readonly string[]).includes(e.level)) throw new Error(`Unknown level "${e.level}": ${e.handle}`);
  const unknown = e.topics.find((t) => !(TOPICS as readonly string[]).includes(t));
  if (unknown) throw new Error(`Unknown topic "${unknown}": ${e.handle}`);
  if ((e.level === "advanced") !== e.topics.length > 0) {
    throw new Error(`Advanced channels need a topic, and lessons have none: ${e.handle}`);
  }
  return e as Channel;
}

export function followedChannels(language: Language): Channel[] {
  return (channels as ChannelEntry[]).map(toChannel).filter((c) => c.language === language);
}
