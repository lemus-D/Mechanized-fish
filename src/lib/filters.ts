import type { FeedVideo } from "@/lib/feed";
import { LEVELS, type Level } from "@/lib/levels";
import { TOPICS, type Topic } from "@/lib/topics";

export interface Filters {
  /** null shows every level. */
  level: Level | null;
  /** Empty shows every topic. */
  topics: Topic[];
}

export const NO_FILTERS: Filters = { level: null, topics: [] };

const KEY = "mf:filters";

/** Lessons aren't sorted by topic, so topics only apply where native content is shown. */
export function topicsApply(level: Level | null) {
  return level === null || level === "advanced";
}

export function isFiltering(f: Filters) {
  return f.level !== null || f.topics.length > 0;
}

export function matches(v: FeedVideo, f: Filters) {
  if (f.level && v.level !== f.level) return false;
  return !topicsApply(f.level) || f.topics.length === 0 || v.topics.some((t) => f.topics.includes(t));
}

export function parseFilters(raw: string | null): Filters {
  try {
    const v = JSON.parse(raw ?? "");
    return {
      level: LEVELS.includes(v.level) ? v.level : null,
      topics: Array.isArray(v.topics) ? TOPICS.filter((t) => v.topics.includes(t)) : [],
    };
  } catch {
    return NO_FILTERS;
  }
}

export function loadFilters() {
  return parseFilters(localStorage.getItem(KEY));
}

export function saveFilters(f: Filters) {
  localStorage.setItem(KEY, JSON.stringify(f));
}
