/**
 * Compiles videos into the database.
 *
 *   npm run ingest                       # discover new videos for every language, then refresh stale ones
 *   npm run ingest -- --lang es          # one language
 *   npm run ingest -- --refresh-only     # only re-check stored videos
 *   npm run ingest -- --allow-unknown-language
 *
 * YouTube's API policies limit how long API data may be stored without being
 * refreshed, so stored metadata is re-checked after REFRESH_AFTER_DAYS.
 */
import { getPool } from "@/lib/db";
import { LANGUAGES, isLanguage, type Language } from "@/lib/languages";
import { createYouTubeAdapter } from "@/lib/sources/youtube";
import type { SourceAdapter, VideoCandidate } from "@/lib/sources/types";

const REFRESH_AFTER_DAYS = 25;

function parseArgs(argv: string[]) {
  const args = { langs: [...LANGUAGES] as Language[], refreshOnly: false, allowUnknownLanguage: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--lang") {
      const v = argv[++i];
      if (!isLanguage(v)) throw new Error(`--lang must be one of ${LANGUAGES.join(", ")}`);
      args.langs = [v];
    } else if (a === "--refresh-only") args.refreshOnly = true;
    else if (a === "--allow-unknown-language") args.allowUnknownLanguage = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return args;
}

async function upsert(videos: VideoCandidate[]): Promise<number> {
  const pool = getPool();
  let inserted = 0;
  for (const v of videos) {
    const res = await pool.query(
      `INSERT INTO videos (platform, external_id, language, title, creator_name, creator_url, source_url,
                           thumbnail_url, duration_seconds, has_captions, published_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (platform, external_id) DO UPDATE SET
         title = EXCLUDED.title, creator_name = EXCLUDED.creator_name, creator_url = EXCLUDED.creator_url,
         thumbnail_url = EXCLUDED.thumbnail_url, duration_seconds = EXCLUDED.duration_seconds,
         has_captions = EXCLUDED.has_captions, refreshed_at = now()
       RETURNING (xmax = 0) AS inserted`,
      [v.platform, v.externalId, v.language, v.title, v.creatorName, v.creatorUrl, v.sourceUrl,
       v.thumbnailUrl, v.durationSeconds, v.hasCaptions, v.publishedAt],
    );
    if (res.rows[0]?.inserted) inserted++;
  }
  return inserted;
}

async function refreshStale(adapter: SourceAdapter) {
  const pool = getPool();
  const { rows } = await pool.query<{ external_id: string; language: Language }>(
    `SELECT external_id, language FROM videos
     WHERE platform = $1 AND is_active AND refreshed_at < now() - make_interval(days => $2)`,
    [adapter.platform, REFRESH_AFTER_DAYS],
  );
  if (rows.length === 0) return console.log(`[${adapter.platform}] nothing to refresh`);
  const langById = new Map(rows.map((r) => [r.external_id, r.language]));
  const fresh = await adapter.refresh([...langById.keys()], (id) => langById.get(id)!);
  const keep = [...fresh.values()].filter((v): v is VideoCandidate => v !== null);
  const gone = [...fresh.entries()].filter(([, v]) => v === null).map(([id]) => id);
  await upsert(keep);
  if (gone.length) {
    await pool.query(
      `UPDATE videos SET is_active = false, refreshed_at = now() WHERE platform = $1 AND external_id = ANY($2)`,
      [adapter.platform, gone],
    );
  }
  console.log(`[${adapter.platform}] refreshed ${keep.length}, deactivated ${gone.length}`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) throw new Error("YOUTUBE_API_KEY is not set (see .env.example)");

  const adapters: SourceAdapter[] = [
    createYouTubeAdapter({ apiKey, allowUnknownLanguage: args.allowUnknownLanguage }),
  ];

  for (const adapter of adapters) {
    if (!args.refreshOnly) {
      for (const lang of args.langs) {
        const found = await adapter.discover(lang);
        const inserted = await upsert(found);
        console.log(`[${adapter.platform}:${lang}] ${inserted} new, ${found.length - inserted} already stored`);
      }
    }
    await refreshStale(adapter);
  }
  await getPool().end();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
