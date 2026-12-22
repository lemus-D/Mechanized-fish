# Mechanized-fish
TikTok for learning a language.

A mobile-first web app with a vertical swipe feed of short videos in the language you're learning. English speakers watch Spanish; Spanish speakers watch English. Captions can be off, in the target language, or translated into your own.

Videos are compiled from public platforms, never downloaded or re-hosted. We store each video's ID and metadata and play it through the platform's official embedded player. Only YouTube Shorts are supported for now.

## Stack

- Next.js (App Router, static export) + Tailwind, hosted on GitHub Pages
- YouTube Data API v3 for discovery, YouTube IFrame Player API for playback
- No server or database: the video library is one JSON file per language, built by GitHub Actions

## Setup

```bash
npm install
cp .env.example .env          # set YOUTUBE_API_KEY
npm run ingest                # fetch Spanish + English Shorts into public/data
npm run dev                   # http://localhost:3000
```

To get a YouTube API key: Google Cloud console → enable "YouTube Data API v3" → Credentials → API key. Restrict it to that API.

## Deployment

`.github/workflows/deploy.yml` tests, ingests, builds and deploys the site to GitHub Pages:

- **Daily, or when run by hand:** searches for new videos and re-checks the published ones.
- **On push to `main`:** only re-checks the published videos, to save API quota.

The published site holds the library: each run reads the current JSON files from it, so nothing is committed to the repo. If a run fails, the previous site stays up.

One-time setup: set Settings → Pages → Source to "GitHub Actions", and add `YOUTUBE_API_KEY` as a repository secret.

GitHub turns off scheduled workflows in public repos after 60 days without repo activity. If that happens, re-enable the workflow in the Actions tab.

## Ingest

```bash
npm run ingest                          # discover new videos for all languages, re-check known ones
npm run ingest -- --lang es             # one language
npm run ingest -- --refresh-only        # only re-check known videos
npm run ingest -- --allow-unknown-language
```

A video is accepted when it's public, embeddable, ≤ 3 minutes, vertical, and YouTube reports its spoken language as the target language. Videos with no reported language are skipped by default, because many of them are in the wrong language.

Quota: each search costs 100 units against the default 10,000/day. One full run uses about 3,200 units (16 queries × 2 languages). Search terms are in `src/lib/sources/youtube.ts`.

Every known video is re-checked on each run, since YouTube's API policies limit how long API data can be kept without a refresh. Videos that were deleted or made private, or that can no longer be embedded, are dropped. Each language is capped at 2,000 videos.

### Levels and topics

- **Beginner and intermediate** videos are language lessons, found with lesson searches. YouTube has no difficulty rating and doesn't share transcripts, so the level comes from cues in the title and channel name ("A1", "slow", "para principiantes"). Lessons that don't state a level count as intermediate. See `src/lib/levels.ts`.
- **Advanced** videos are ordinary videos made for native speakers. They're grouped by topic, based on which search found them.

## Layout

| Path | What |
| --- | --- |
| `src/lib/sources/` | One adapter per platform (`SourceAdapter` in `types.ts`) |
| `scripts/ingest.ts` | Runs adapters and writes `public/data/<language>.json` |
| `src/lib/library.ts` | Merges new videos with known ones |
| `src/lib/filters.ts` | Level and topic filters, stored in `localStorage` |
| `src/lib/feed.ts` | Loads and shuffles the feed in the browser |
| `.github/workflows/deploy.yml` | Daily ingest and Pages deployment |
| `src/components/Feed.tsx` | Swipe feed, mute/captions controls |
| `src/components/players/` | One player component per platform |

Adding TikTok/Instagram later means writing a new adapter and player component and adding the platform to the `Platform` type.

## Tests

```bash
npm test
```

## Known limitations

- Translated captions are YouTube's machine translation unless the creator uploaded that language. YouTube limits how often it will translate (HTTP 429) and doesn't report the failure to the page, so translated captions sometimes don't appear. Videos with no captions at all, not even auto-generated ones, show none.
- The runtime captions toggle uses the player's `captions` module, which works but isn't in YouTube's documented API. If YouTube changes it, captions fall back to the `cc_load_policy` set when each player is created.
- Browsers block unmuted autoplay until the user interacts, so the feed starts muted, with a "Tap for sound" button.
- No accounts yet. The language choice and filters are stored in `localStorage`.
