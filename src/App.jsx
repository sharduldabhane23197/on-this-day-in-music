import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, CalendarDays, Disc3, ExternalLink, Headphones,
  Music2, Search, Shuffle, Sparkles, Radio, Database, LoaderCircle
} from "lucide-react";
import curatedSongs from "./songs";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];
const BASE = import.meta.env.BASE_URL || "/";

function dateKey(date) {
  return `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function prettyDate(date) {
  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}
function fullDate(date) {
  return date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}
function formatReleaseDate(value) {
  if (!value) return "Release date not supplied";
  const parts = value.split("-");
  if (parts.length === 3) return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
  if (parts.length === 2) return `${MONTHS[Number(parts[1]) - 1]} ${parts[0]}`;
  return value;
}
function mergeSongs(key, archive) {
  const handPicked = curatedSongs[key] || [];
  const database = archive?.dates?.[key] || [];
  const seen = new Set(handPicked.map(song => `${song.title.toLowerCase()}|${song.artist.toLowerCase()}`));
  const additions = database.filter(song => {
    const id = `${song.title.toLowerCase()}|${song.artist.toLowerCase()}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  return [...handPicked, ...additions];
}

function Artwork({ song, large = false }) {
  const [failed, setFailed] = useState(false);
  const src = song.cover || song.coverUrl;
  return (
    <div className={`artwork ${large ? "artwork-large" : ""}`}>
      {src && !failed ? (
        <img src={src} alt={`${song.album || song.title} artwork`} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <div className="artwork-placeholder"><Disc3 size={large ? 68 : 31} strokeWidth={1} /><span>NO ARTWORK</span></div>
      )}
    </div>
  );
}

function SongCard({ song, index, active, onClick }) {
  return (
    <button className={`song-card ${active ? "active" : ""}`} onClick={onClick}>
      <span className="card-index">{String(index + 1).padStart(2, "0")}</span>
      <Artwork song={song} />
      <span className="card-copy">
        <strong>{song.title}</strong>
        <span>{song.artist}</span>
        <small>{song.year || song.releaseDate?.slice(0, 4) || "Year unavailable"} · {song.album || "Single / release"}</small>
      </span>
      <ArrowRight className="card-arrow" size={17} />
    </button>
  );
}

export default function App() {
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [archive, setArchive] = useState(null);
  const [selectedSongId, setSelectedSongId] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [archiveError, setArchiveError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`${BASE}data/music-history.json`)
      .then(response => {
        if (!response.ok) throw new Error(`Archive file unavailable (${response.status})`);
        return response.json();
      })
      .then(data => { if (!cancelled) setArchive(data); })
      .catch(error => { if (!cancelled) setArchiveError(error.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const key = dateKey(selectedDate);
  const songs = useMemo(() => mergeSongs(key, archive), [key, archive]);
  const historyItems = archive?.history?.[key] || [];
  const filteredSongs = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return songs;
    return songs.filter(song => `${song.title} ${song.artist} ${song.album} ${song.genre}`.toLowerCase().includes(term));
  }, [songs, search]);

  const featured = songs.find(song => song.id === selectedSongId) || songs[0] || null;
  const heroBackground = curatedSongs[key]?.find(song => song.background)?.background;
  const heroStyle = heroBackground ? { "--hero-image": `url("${heroBackground}")` } : undefined;

  useEffect(() => {
    setSelectedSongId("");
    setSearch("");
  }, [key]);

  function moveDay(amount) {
    setSelectedDate(current => {
      const next = new Date(current);
      next.setDate(next.getDate() + amount);
      return next;
    });
  }
  function goToday() { setSelectedDate(new Date()); }
  function randomDate() {
    const day = Math.floor(Math.random() * 366);
    const leapCalendarDate = new Date(2024, 0, day + 1);
    const month = leapCalendarDate.getMonth();
    const date = leapCalendarDate.getDate();
    const year = month === 1 && date === 29 ? 2024 : selectedDate.getFullYear();
    setSelectedDate(new Date(year, month, date));
  }
  function selectDate(event) {
    if (!event.target.value) return;
    const [year, month, day] = event.target.value.split("-").map(Number);
    setSelectedDate(new Date(year, month - 1, day));
  }

  return (
    <main className="site-shell">
      <header className="topbar">
        <a className="brand" href={BASE} onClick={event => { event.preventDefault(); goToday(); }}>
          <span className="brand-mark"><Music2 size={19} /></span>
          <span>ON THIS DAY <b>IN MUSIC</b></span>
        </a>
        <div className="top-actions">
          <span className="archive-status"><span /> MUSIC HISTORY ARCHIVE</span>
          <button className="today-button" onClick={goToday}>Today</button>
        </div>
      </header>

      <section className={`hero ${heroBackground ? "has-image" : ""}`} style={heroStyle}>
        <div className="hero-shade" />
        <div className="hero-content">
          <div className="eyebrow"><span className="live-dot" /> A DATE. A DECADE. A SOUNDTRACK.</div>
          <p className="date-line"><CalendarDays size={15} /> {fullDate(selectedDate).toUpperCase()}</p>
          <h1>Every date has<br /><em>a soundtrack.</em></h1>
          <p className="hero-intro">Explore the songs and records that entered music history on this day. Discover the recordings, the artists, and the stories behind them.</p>
          <div className="date-controls">
            <button aria-label="Previous day" onClick={() => moveDay(-1)}><ArrowLeft size={18} /></button>
            <span>{prettyDate(selectedDate)}</span>
            <button aria-label="Next day" onClick={() => moveDay(1)}><ArrowRight size={18} /></button>
            <button className="random-button" onClick={randomDate}><Shuffle size={15} /> Random day</button>
            <label className="date-picker-wrap" title="Choose a date">
              <CalendarDays size={15} />
              <input aria-label="Choose date" type="date" value={`${selectedDate.getFullYear()}-${String(selectedDate.getMonth()+1).padStart(2,"0")}-${String(selectedDate.getDate()).padStart(2,"0")}`} onChange={selectDate} />
            </label>
          </div>
        </div>
      </section>

      <section className="archive-section">
        <div className="section-heading">
          <div>
            <p className="section-kicker"><span /> THE DAILY ARCHIVE <span /></p>
            <h2>Songs &amp; albums from <em>{prettyDate(selectedDate)}</em></h2>
            <p className="section-subtitle">
              {songs.length ? `${songs.length} curated or catalog release${songs.length === 1 ? "" : "s"} associated with this date` : "No verified release records are currently listed for this date."}
            </p>
          </div>
          <div className="source-chip"><Database size={14} /> Curated releases + catalog metadata</div>
        </div>

        {loading ? (
          <div className="loading-state"><LoaderCircle className="spin" size={24} /> Loading the music archive…</div>
        ) : songs.length ? (
          <div className="archive-layout">
            <div className="song-list-panel">
              <div className="list-toolbar">
                <span>{filteredSongs.length} MATCHES</span>
                <label className="search-box"><Search size={15} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search songs or artists" /></label>
              </div>
              <div className="song-list">
                {filteredSongs.map((song, index) => (
                  <SongCard key={song.id || `${song.title}-${song.artist}`} song={song} index={index} active={featured?.id === song.id} onClick={() => setSelectedSongId(song.id)} />
                ))}
                {!filteredSongs.length && <p className="no-results">No songs match “{search}”. Try another title or artist.</p>}
              </div>
              <p className="list-note">Select any recording to read its details. Database order reflects catalog matches, not an official popularity ranking.</p>
            </div>

            {featured && (
              <article className="feature-panel">
                <div className="feature-topline"><span><Sparkles size={14} /> {featured.source === "MusicBrainz" ? "FROM THE MUSICBRAINZ CATALOG" : "EDITOR'S FEATURE"}</span><span>{featured.year || ""}</span></div>
                <div className="feature-main">
                  <Artwork song={featured} large />
                  <div className="feature-copy">
                    <p className="release-tag">RELEASED {formatReleaseDate(featured.releaseDate)}</p>
                    <h3>{featured.title}</h3>
                    <p className="feature-artist">{featured.artist}</p>
                    <div className="metadata"><span>{featured.album || "Album not listed"}</span><i /><span>{featured.genre || "Genre not listed"}</span></div>
                    <div className="listen-links">
                      {featured.spotifyUrl && <a className="listen-button spotify" href={featured.spotifyUrl} target="_blank" rel="noreferrer"><Headphones size={16} /> Spotify <ExternalLink size={12} /></a>}
                      {featured.youtubeUrl && <a className="listen-button youtube" href={featured.youtubeUrl} target="_blank" rel="noreferrer">YouTube <ExternalLink size={12} /></a>}
                      {featured.musicbrainzUrl && <a className="text-link" href={featured.musicbrainzUrl} target="_blank" rel="noreferrer">MusicBrainz record <ExternalLink size={12} /></a>}
                    </div>
                  </div>
                </div>
                <div className="story-grid">
                  <section className="story-block"><p className="block-label">01 / THE STORY</p><h4>{featured.story ? "The background" : "A release in music history"}</h4><p>{featured.story || `MusicBrainz lists ${featured.title} by ${featured.artist} with an earliest release date of ${formatReleaseDate(featured.releaseDate)}. This is catalog metadata; release dates can vary by country and edition.`}</p></section>
                  <section className="story-block"><p className="block-label">02 / DID YOU KNOW?</p><h4>{featured.trivia ? "A detail worth remembering" : "Explore the recording"}</h4><p>{featured.trivia || `The recording is part of the community-maintained MusicBrainz catalog. Open its record to inspect linked releases, artist credits, and community-submitted tags.`}</p></section>
                  <section className="story-block"><p className="block-label">03 / THE LEGACY</p><h4>{featured.impact ? "Why it still matters" : "Keep discovering"}</h4><p>{featured.impact || "Popularity and historical impact are not supplied by this release-date lookup. Use the listening links to explore the recording and compare different versions."}</p></section>
                </div>
              </article>
            )}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon"><Disc3 size={42} /></div>
            <p className="block-label">RELEASE ARCHIVE</p>
            <h3>No verified release entry yet.</h3>
            <p>{archiveError ? "The local archive could not be loaded. Historical events may also be unavailable until the data file is restored." : "Release dates vary by country and edition. Rather than inventing a release, explore the verified music-history entries below."}</p>
          </div>
        )}

        <section className="history-section">
          <div className="section-heading history-heading">
            <div>
              <p className="section-kicker"><span /> THE MUSIC HISTORY TIMELINE <span /></p>
              <h2>Also happening on <em>{prettyDate(selectedDate)}</em></h2>
              <p className="section-subtitle">Music-related events, artist birthdays and remembrances from this date in history.</p>
            </div>
            <div className="source-chip"><Radio size={14} /> Wikimedia On This Day</div>
          </div>
          {historyItems.length ? (
            <div className="history-grid">
              {historyItems.map((item, index) => (
                <article className="history-card" key={item.id || `${item.year}-${item.title}-${index}`}>
                  <div className="history-card-top"><span>{item.label || "Music history"}</span><strong>{item.year || "Year unknown"}</strong></div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                  {item.url && <a href={item.url} target="_blank" rel="noreferrer">Read source <ExternalLink size={12} /></a>}
                </article>
              ))}
            </div>
          ) : (
            <div className="history-empty">{loading ? "Loading historical events…" : archiveError ? "Historical entries could not be loaded. Run npm run refresh:data to rebuild the archive." : "No music-related events were identified for this date in the current source archive."}</div>
          )}
        </section>

        <div className="data-note">
          <Radio size={16} />
          <p><strong>About the data:</strong> Release entries are kept separate from historical events. MusicBrainz is a community-maintained catalog and is not a popularity chart; only exact-date release metadata should be shown as a release. The history timeline filters Wikimedia's On This Day feed for music-related events, births and deaths. Entries link to their source articles. Neither source is exhaustive, and dates can vary by country, format and edition.</p>
        </div>
      </section>

      <footer className="footer">
        <div className="footer-brand"><Disc3 size={20} /> ON THIS DAY IN MUSIC</div>
        <p>366 dates. Countless stories. The music lives on.</p>
        <span>MADE FOR THE LOVE OF MUSIC</span>
      </footer>
    </main>
  );
}
