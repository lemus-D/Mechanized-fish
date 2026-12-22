# Mechanized-fish
TikTok for learning a language.

A mobile-first web app with a vertical swipe feed of short videos in the language you're learning. English speakers watch Spanish; Spanish speakers watch English. Captions in the target language can be toggled on or off.

Videos are compiled from public platforms, never downloaded or re-hosted. We store each video's ID and metadata and play it through the platform's official embedded player. Only YouTube Shorts are supported for now.

## Stack

- Next.js (App Router) + Tailwind
- Postgres via `pg`
- YouTube Data API v3 for discovery, YouTube IFrame Player API for playback

## Setup

```bash
npm install
cp .env.example .env          # set DATABASE_URL and YOUTUBE_API_KEY
npm run db:migrate            # create tables
npm run ingest                # fetch Spanish + English Shorts into the DB
npm run dev                   # http://localhost:3000
```

To get a YouTube API key: Google Cloud console → enable "YouTube Data API v3" → Credentials → API key. Restrict it to that API.

## Ingest

```bash
npm run ingest                          # discover new videos for all languages, refresh stale ones
npm run ingest -- --lang es             # one language
npm run ingest -- --refresh-only        # only re-check stored videos
npm run ingest -- --allow-unknown-language
```

A video is accepted when it's public, embeddable, ≤ 3 minutes, vertical, and YouTube reports its spoken language as the target language. Videos with no reported language are skipped by default, because many of them are in the wrong language.

Quota: each search costs 100 units against the default 10,000/day. One full run uses about 2,000 units (10 queries × 2 languages). Search terms are in `src/lib/sources/youtube.ts`.

Stored metadata is re-checked after 25 days, since YouTube's API policies limit how long API data can be kept without a refresh. Videos that were deleted or made private, or that can no longer be embedded, are deactivated. Run ingest on a schedule, e.g. daily cron.

## Layout

| Path | What |
| --- | --- |
| `db/schema.sql` | `videos` table (platform-agnostic) |
| `src/lib/sources/` | One adapter per platform (`SourceAdapter` in `types.ts`) |
| `scripts/ingest.ts` | Runs adapters, upserts, refreshes |
| `src/app/api/feed/route.ts` | Shuffled, paginated feed per language |
| `src/components/Feed.tsx` | Swipe feed, mute/captions controls |
| `src/components/players/` | One player component per platform |

Adding TikTok/Instagram later means writing a new adapter and player component and adding the platform to the `Platform` type.

## Tests

```bash
npm test          # unit tests; the feed DB tests run when DATABASE_URL is set
```

## Known limitations

- The runtime captions toggle uses the player's `captions` module, which works but isn't in YouTube's documented API. If YouTube changes it, captions fall back to the `cc_load_policy` set when each player is created.
- Browsers block unmuted autoplay until the user interacts, so the feed starts muted, with a "Tap for sound" button.
- No accounts yet. The language choice is stored in `localStorage`.
