/**
 * Refreshes the 366-day music-history archive from Wikimedia's On This Day feed.
 *
 * The feed supplies historical events, births and deaths for each month/day.
 * We keep only entries whose text or linked article identifies a music connection.
 * Existing release records (curated or previously imported) are preserved.
 *
 * Run: npm run refresh:data
 */
import fs from "node:fs/promises";
import path from "node:path";

const API = "https://en.wikipedia.org/api/rest_v1/feed/onthisday/all";
const OUT = path.resolve("public/data/music-history.json");
const LEGACY_OUT = path.resolve("public/data/musicbrainz.json");
const USER_AGENT = "OnThisDayInMusic/3.0 (https://sharduldabhane.github.io/)";
const WAIT_MS = 1100;
const MAX_ATTEMPTS = 5;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const MUSIC_TERMS = /\b(music|musical|singer|songwriter|composer|musician|vocalist|band|orchestra|symphony|opera|jazz|rock|pop music|hip[ -]?hop|rap music|country music|blues|folk music|heavy metal|punk rock|disco|reggae|electronic music|recording artist|record label|album|single|soundtrack|concert|tour|grammy|billboard|chart|recorded|released|debut|performer|guitarist|pianist|drummer|bassist|violinist|rapper|dj\b)\b/i;
const RELEASE_TERMS = /\b(releas(?:e|ed|es|ing)|album|single|ep\b|debut|chart(?:ed|s)?|number[- ]one|no\. 1|top ten|record(?:ing)? debut)\b/i;

function dateKey(month, day) {
  return `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function makeDateList() {
  const dates = [];
  for (let month = 0; month < 12; month++) {
    const count = new Date(2024, month + 1, 0).getDate();
    for (let day = 1; day <= count; day++) dates.push({ month: month + 1, day });
  }
  return dates;
}

function pageUrl(page) {
  return page?.content_urls?.desktop?.page || page?.content_urls?.mobile?.page ||
    (page?.title ? `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replaceAll(" ", "_"))}` : "");
}

function normalizeEntry(entry, category) {
  const pages = Array.isArray(entry.pages) ? entry.pages : [];
  const relevantPage = pages.find(page => MUSIC_TERMS.test(`${page.title || ""} ${page.extract || ""}`)) || pages[0];
  const summary = String(entry.text || "").replace(/\s+/g, " ").trim();
  const pageTitle = relevantPage?.title || "Music history event";
  const combined = `${summary} ${pages.map(page => `${page.title || ""} ${page.extract || ""}`).join(" ")}`;
  if (!MUSIC_TERMS.test(combined)) return null;

  const year = Number(entry.year) || null;
  const kind = category === "births" ? "birth" : category === "deaths" ? "death" : "event";
  const releaseLike = kind === "event" && RELEASE_TERMS.test(summary);
  return {
    id: `${kind}-${year || "unknown"}-${String(pageTitle).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
    kind,
    label: kind === "birth" ? "Music birth" : kind === "death" ? "Music remembrance" : releaseLike ? "Release / chart milestone" : "Music history",
    title: pageTitle,
    year,
    text: summary || relevantPage?.extract || "",
    url: pageUrl(relevantPage),
    source: "Wikipedia On This Day"
  };
}

async function fetchJson(url) {
  let lastError;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" }
      });
      if (response.ok) return await response.json();
      const retryAfter = Number(response.headers.get("retry-after"));
      if (![429, 500, 502, 503, 504].includes(response.status)) {
        throw new Error(`Wikimedia returned HTTP ${response.status}`);
      }
      lastError = new Error(`Wikimedia returned HTTP ${response.status}`);
      const delay = retryAfter > 0 ? retryAfter * 1000 : Math.min(30000, 2000 * (2 ** attempt));
      console.warn(`  Temporary API response; retrying in ${Math.ceil(delay / 1000)}s.`);
      await sleep(delay);
    } catch (error) {
      lastError = error;
      if (attempt < MAX_ATTEMPTS - 1) await sleep(Math.min(30000, 2000 * (2 ** attempt)));
    }
  }
  throw lastError || new Error("Request failed after retries");
}

async function fetchHistory(month, day) {
  const url = `${API}/${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`;
  const payload = await fetchJson(url);
  const entries = [];
  for (const category of ["events", "births", "deaths"]) {
    for (const entry of payload?.[category] || []) {
      const normalized = normalizeEntry(entry, category);
      if (normalized) entries.push(normalized);
    }
  }
  const unique = [...new Map(entries.map(item => [item.id, item])).values()];
  unique.sort((a, b) => (a.year || 0) - (b.year || 0) || a.title.localeCompare(b.title));
  return unique;
}

async function main() {
  const dates = makeDateList();
  const currentArchive = await fs.readFile(OUT, "utf8").then(JSON.parse).catch(() => null);
  const legacyArchive = await fs.readFile(LEGACY_OUT, "utf8").then(JSON.parse).catch(() => null);
  const existing = {
    dates: { ...(legacyArchive?.dates || {}), ...(currentArchive?.dates || {}) },
    history: { ...(legacyArchive?.history || {}), ...(currentArchive?.history || {}) }
  };
  const archive = {
    schemaVersion: 3,
    generatedAt: new Date().toISOString(),
    sources: [
      "MusicBrainz (existing release records; exact-date metadata only)",
      "Wikimedia On This Day feed (music-related events, births and deaths)"
    ],
    dates: {},
    history: {}
  };
  let failures = 0;
  let totalHistory = 0;

  for (let index = 0; index < dates.length; index++) {
    const { month, day } = dates[index];
    const key = dateKey(month, day);
    // Do not throw away the previous release archive while refreshing history.
    archive.dates[key] = existing?.dates?.[key] || [];
    try {
      const entries = await fetchHistory(month, day);
      // Empty filtered results are valid, but retaining prior data avoids destructive
      // updates if the upstream feed changes its editorial coverage unexpectedly.
      archive.history[key] = entries.length ? entries : (existing?.history?.[key] || []);
      totalHistory += archive.history[key].length;
      process.stdout.write(`[${index + 1}/${dates.length}] ${key}: ${archive.history[key].length} music-history entries; ${archive.dates[key].length} release records retained\n`);
    } catch (error) {
      failures++;
      archive.history[key] = existing?.history?.[key] || [];
      console.error(`Could not refresh ${key}: ${error.message}`);
    }
    if (index < dates.length - 1) await sleep(WAIT_MS);
  }

  await fs.mkdir(path.dirname(OUT), { recursive: true });
  const temp = `${OUT}.tmp`;
  await fs.writeFile(temp, `${JSON.stringify(archive, null, 2)}\n`);
  await fs.rename(temp, OUT);
  console.log(`\nSaved ${OUT}. ${totalHistory} music-history entries indexed.`);
  console.log(`${failures} date(s) failed; previous history and release data were retained where available.`);
  if (failures === dates.length) process.exitCode = 1;
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
