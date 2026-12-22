# Mechanized-fish
TikTok for learning a language.

A mobile-first web app with a vertical swipe feed of short videos in the language you're learning. English speakers watch Spanish; Spanish speakers watch English. Captions can be off, in the target language, or translated into your own.

Videos are compiled from public platforms, never downloaded or re-hosted. We store each video's ID and metadata and play it through the platform's official embedded player. YouTube Shorts are found automatically, by search and from a list of channels; TikTok videos and Instagram Reels come from a list kept by hand.

## Stack

- Next.js (App Router, static export) + Tailwind, hosted on GitHub Pages
- YouTube Data API v3 for discovery
- YouTube IFrame Player API, TikTok embed player and Instagram embeds for playback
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
- **On push to `main`:** doesn't search, to save API quota. It still reads the followed channels and re-checks the published videos.

The published site holds the library: each run reads the current JSON files from it, so nothing is committed to the repo. If a run fails, the previous site stays up.

One-time setup: set Settings → Pages → Source to "GitHub Actions", and add `YOUTUBE_API_KEY` as a repository secret.

GitHub turns off scheduled workflows in public repos after 60 days without repo activity. If that happens, re-enable the workflow in the Actions tab.

## Ingest

```bash
npm run ingest                          # search, read followed channels, re-check known videos
npm run ingest -- --lang es             # one language
npm run ingest -- --refresh-only        # everything except searching
npm run ingest -- --allow-unknown-language
```

A video is accepted when it's public, embeddable, ≤ 3 minutes, vertical, and YouTube reports its spoken language as the target language. Videos with no reported language are skipped by default, because many of them are in the wrong language. Videos from followed channels are the exception: they're skipped only if they report another language.

Quota: each search costs 100 units against the default 10,000/day. A full run's searches use about 3,200 units (16 queries × 2 languages); following a channel uses about 4. Search terms are in `src/lib/sources/youtube.ts`.

Every known video is re-checked on each run, since YouTube's API policies limit how long API data can be kept without a refresh. Videos that were deleted or made private, or that can no longer be embedded, are dropped. Each language is capped at 2,000 videos.

### Followed channels

`src/data/channels.json` lists YouTube channels picked by hand. Every run looks at each one's 100 newest uploads and takes up to 30 that fit the feed:

```json
{ "id": "UCouyFdE9-Lrjo3M_2idKq1A", "handle": "DreamingSpanish", "language": "es", "level": "intermediate", "topics": [] }
```

- To find the ID, open the channel on YouTube, then "...more" → Share channel → Copy channel ID. The handle is only a label.
- `level` and `topics` work as they do for TikTok and Instagram below, and apply to all of the channel's videos. The one exception: a lesson whose title states a level ("A1", "intermediate") gets that level.
- Removing a channel stops new videos. Ones already published stay.
- `npm test` checks the file.

### Levels and topics

- **Beginner and intermediate** videos are language lessons, found with lesson searches. YouTube has no difficulty rating and doesn't share transcripts, so the level comes from cues in the title and channel name ("A1", "slow", "para principiantes"). Lessons that don't state a level count as intermediate. See `src/lib/levels.ts`.
- **Advanced** videos are ordinary videos made for native speakers. They're grouped by topic, based on which search found them.

## TikTok and Instagram

Neither platform lets a site like this search for videos, and both forbid scraping. So these videos are listed by hand in `src/data/curated.json`:

```json
{
  "url": "https://www.tiktok.com/@creator/video/1234567890123456789",
  "language": "es",
  "level": "advanced",
  "topics": ["food"],
  "title": "Short description in your own words",
  "creator": "creator"
}
```

- `level` is `beginner` or `intermediate` for lessons, which have no topics (`[]`). It's `advanced` for ordinary videos, which need at least one topic from `src/lib/topics.ts`.
- Write the title yourself. Meta restricts storing what its API returns about a post.
- Before adding a Reel, open `https://www.instagram.com/reel/<id>/embed/` and check that it plays there. Some, such as those with licensed music, only offer "Watch on Instagram".
- `npm test` checks the file. The list is built into the site, so it doesn't need an ingest run.

One video in four in the feed comes from this list until it runs out. Nothing re-checks the list: a video that has been removed shows "This video can't be played here", and its entry should then be deleted.

## Layout

| Path | What |
| --- | --- |
| `src/lib/sources/` | Adapters for platforms the ingest script can search (`SourceAdapter` in `types.ts`) |
| `src/data/curated.json`, `src/lib/curated.ts` | Hand-kept TikTok and Instagram videos |
| `src/data/channels.json`, `src/lib/channels.ts` | YouTube channels to follow |
| `scripts/ingest.ts` | Runs adapters and writes `public/data/<language>.json` |
| `src/lib/library.ts` | Merges new videos with known ones |
| `src/lib/filters.ts` | Level and topic filters, stored in `localStorage` |
| `src/lib/feed.ts` | Loads and shuffles the feed in the browser |
| `.github/workflows/deploy.yml` | Daily ingest and Pages deployment |
| `src/components/Feed.tsx` | Swipe feed, mute/captions controls |
| `src/components/players/` | One player component per platform |

## Tests

```bash
npm test
```

## Known limitations

- Translated captions are YouTube's machine translation unless the creator uploaded that language. YouTube limits how often it will translate (HTTP 429) and doesn't report the failure to the page, so translated captions sometimes don't appear. Videos with no captions at all, not even auto-generated ones, show none.
- The runtime captions toggle uses the player's `captions` module, which works but isn't in YouTube's documented API. If YouTube changes it, captions fall back to the `cc_load_policy` set when each player is created.
- Instagram has no player API. Reels don't autoplay, and the viewer taps them to play or pause; our mute, captions and pause controls don't apply. TikTok has no captions control, so the captions button is hidden there too.
- Browsers block unmuted autoplay until the user interacts, so the feed starts muted, with a "Tap for sound" button.
- No accounts yet. The language choice and filters are stored in `localStorage`.
