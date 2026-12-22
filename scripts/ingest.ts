/**
 * Compiles videos into public/data/<language>.json, which the site loads directly.
 *
 *   npm run ingest                       # discover new videos and re-check known ones
 *   npm run ingest -- --lang es          # one language
 *   npm run ingest -- --refresh-only     # only re-check known videos (searches only if none have topics)
 *   npm run ingest -- --previous <url>   # read known videos from a published site's data folder
 *   npm run ingest -- --allow-unknown-language
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { FeedFile, FeedVideo } from "@/lib/feed";
import { LANGUAGES, isLanguage, type Language } from "@/lib/languages";
import { updateLibrary } from "@/lib/library";
import { createYouTubeAdapter } from "@/lib/sources/youtube";

const DATA_DIR = "public/data";

function parseArgs(argv: string[]) {
  const args = {
    langs: [...LANGUAGES] as Language[],
    refreshOnly: false,
    allowUnknownLanguage: false,
    previous: null as string | null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--lang") {
      const v = argv[++i];
      if (!isLanguage(v)) throw new Error(`--lang must be one of ${LANGUAGES.join(", ")}`);
      args.langs = [v];
    } else if (a === "--previous") {
      const v = argv[++i];
      if (!v) throw new Error("--previous needs a URL");
      args.previous = v.replace(/\/$/, "");
    } else if (a === "--refresh-only") args.refreshOnly = true;
    else if (a === "--allow-unknown-language") args.allowUnknownLanguage = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return args;
}

async function loadPrevious(language: Language, baseUrl: string | null): Promise<FeedVideo[]> {
  if (baseUrl) {
    const res = await fetch(`${baseUrl}/${language}.json`);
    if (res.status === 404) return []; // nothing published yet
    // Any other failure must stop the run, or it would publish a library missing the known videos.
    if (!res.ok) throw new Error(`Couldn't read published ${language} videos: ${res.status}`);
    return ((await res.json()) as FeedFile).videos;
  }
  const file = `${DATA_DIR}/${language}.json`;
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as FeedFile).videos : [];
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) throw new Error("YOUTUBE_API_KEY is not set (see .env.example)");
  const adapter = createYouTubeAdapter({ apiKey, allowUnknownLanguage: args.allowUnknownLanguage });

  mkdirSync(DATA_DIR, { recursive: true });
  for (const lang of args.langs) {
    const previous = await loadPrevious(lang, args.previous);
    // Search anyway when nothing is published yet, or it was published before topics existed.
    const discover = !args.refreshOnly || !previous.some((v) => v.topics?.length);
    const { videos, added, removed } = await updateLibrary(adapter, lang, previous, discover);
    if (videos.length === 0) throw new Error(`No ${lang} videos; refusing to write an empty feed`);
    const data: FeedFile = { generatedAt: new Date().toISOString(), videos };
    writeFileSync(`${DATA_DIR}/${lang}.json`, JSON.stringify(data));
    console.log(`[${lang}] ${videos.length} videos: ${added} new, ${removed} removed`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
