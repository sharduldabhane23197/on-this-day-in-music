# On This Day in Music — v3

A React + Vite website for `https://sharduldabhane.github.io/` that explores both **music releases** and **music history** for all 366 calendar dates.

## What the archive contains

- **Songs and albums:** hand-curated release entries and any verified exact-date catalog records already present in `public/data/music-history.json`.
- **Music history:** music-related historical events, artist births and artist deaths drawn from Wikipedia's On This Day feed.
- **Source links:** each history item links to its Wikipedia article. Release entries link to MusicBrainz when an identifier is available.
- **Discovery:** browse previous/next dates, jump to today, choose a date, or select a random calendar day.

The two sections are intentionally separate. A birth, concert, chart milestone or other historical event is not mislabeled as a song release. The Wikimedia feed is editorially curated and the music filter is keyword/article based, so it is useful but not exhaustive. MusicBrainz is community-maintained; it is not a chart or popularity ranking, and release dates can vary by country, format and edition.

## Requirements

- Node.js 20+ (Node 22 LTS recommended; Node 26 also works)
- npm
- Git (only needed to push/deploy)

## Run locally (Windows PowerShell)

From the project directory:

```powershell
npm.cmd install
npm.cmd run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173/`.

If PowerShell blocks `npm.ps1`, use `npm.cmd` as shown above, or set a per-user policy once:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

## Build the 366-day history archive

```powershell
npm.cmd run refresh:data
```

The script requests one date at a time, with a delay between requests, retries temporary API errors with backoff, and writes:

```text
public/data/music-history.json
```

The historical section uses Wikimedia's documented On This Day feed endpoint:

```text
https://en.wikipedia.org/api/rest_v1/feed/onthisday/all/MM/DD
```

It examines the feed's events, births and deaths and retains entries whose text or linked article indicates a music connection. The script imports any legacy `public/data/musicbrainz.json` release archive on its first run and keeps previously cached release records and preserves old history entries when an upstream request fails or unexpectedly returns no filtered entries. It writes to a temporary file and renames it only after the refresh completes.

A complete refresh takes several minutes because requests are deliberately spaced. Keep the terminal open until it finishes. If Wikimedia is temporarily unavailable, run the command again later; failed dates retain their last cached history.

After refreshing:

```powershell
npm.cmd run build
npm.cmd run dev
```

## Add a verified release entry

Edit `src/songs.js`. Keys use `MM-DD` and can contain more than one entry:

```js
"12-04": [{
  id: "unique-record-id",
  title: "Song Title",
  artist: "Artist Name",
  releaseDate: "1984-12-04",
  year: 1984,
  album: "Album Name",
  genre: "Pop",
  story: "A fact-checked short history.",
  trivia: "A verified detail.",
  impact: "A sourced note about its chart or cultural impact.",
  spotifyUrl: "https://open.spotify.com/search/...",
  youtubeUrl: "https://www.youtube.com/results?search_query=...",
  source: "Curated editorial entry"
}]
```

Only add a release when the date has been verified. Leave editorial fields blank if you have not checked them. Do not use a Wikipedia event as proof of a precise release date unless the source explicitly says so.

## Automatic refresh and deployment

The repository includes two GitHub Actions workflows:

- `refresh-music-data.yml` can be run manually and is scheduled monthly. It refreshes the 366-day history archive, commits the generated JSON when it changes, builds and deploys the site.
- `deploy.yml` builds and deploys the site when code is pushed to `main`.

For GitHub Pages, choose **Settings → Pages → GitHub Actions** as the deployment source. The Vite base path is `/`, appropriate for `https://sharduldabhane.github.io/`.

## Data sources and attribution

- Music-history feed: [Wikimedia On This Day](https://www.mediawiki.org/wiki/Wikifeeds/en) and the linked English Wikipedia articles.
- Music release/catalog metadata: [MusicBrainz](https://musicbrainz.org/), where available; [MusicBrainz API documentation](https://musicbrainz.org/doc/MusicBrainz_API).
- Album artwork: Cover Art Archive URLs when an artwork identifier exists.
- Listening destinations: Spotify and YouTube search links. The app does not stream or host audio.

The Wikimedia On This Day feed is documented as experimental. The project therefore caches results locally and does not depend on a live API call when a visitor opens the website.
