import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Clock,
  Disc3,
  ExternalLink,
  Globe2,
  Headphones,
  Music2,
  Pause,
  Play,
  Search,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { recommendationService } from "../services/api";
import { MusicHistoryItem, MusicTrack } from "../types";
import {
  CATEGORY_MAP,
  LANGUAGE_STYLES,
  MUSIC_CATEGORIES,
  MUSIC_LANGUAGES,
  MusicLanguageFilter,
} from "../data/musicCategories";
import { CategoryCard } from "../components/music/CategoryCard";
import { SongCard, SongThumbnail } from "../components/music/SongCard";
import { staggerContainer } from "../animations/variants";

export const MusicPage: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>("Auto");
  const [selectedLanguage, setSelectedLanguage] =
    useState<MusicLanguageFilter>("All Languages");
  const [searchInput, setSearchInput] = useState<string>("");
  const [activeSearchQuery, setActiveSearchQuery] = useState<string>("");

  const [activeMoodCategory, setActiveMoodCategory] = useState<string>("Relaxing");
  const [detectedExpression, setDetectedExpression] = useState<string | null>(null);
  const [sourceNote, setSourceNote] = useState<string>("");
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [recentlyPlayed, setRecentlyPlayed] = useState<MusicHistoryItem[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tracksSectionRef = useRef<HTMLDivElement | null>(null);

  const loadHistoryAndCounts = useCallback(async () => {
    try {
      const [hist, cats] = await Promise.all([
        recommendationService.musicHistory(8),
        recommendationService.musicCategories(),
      ]);
      setRecentlyPlayed(hist || []);
      const counts: Record<string, number> = {};
      (cats || []).forEach((c: { name: string; curated_count: number }) => {
        counts[c.name] = c.curated_count;
      });
      setCategoryCounts(counts);
    } catch {
      // non-blocking
    }
  }, []);

  const loadMusic = useCallback(
    async (cat: string, lang: MusicLanguageFilter, q: string) => {
      setLoading(true);
      try {
        const res = await recommendationService.music({
          category: cat === "Auto" ? undefined : cat,
          language: lang,
          q: q.trim() || undefined,
        });
        setActiveMoodCategory(res.mood_category);
        setDetectedExpression(res.detected_expression || null);
        setTracks(res.tracks || []);
        setSourceNote(res.source_note || "");
      } catch {
        setTracks([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadMusic(selectedCategory, selectedLanguage, activeSearchQuery);
  }, [selectedCategory, selectedLanguage, activeSearchQuery, loadMusic]);

  useEffect(() => {
    loadHistoryAndCounts();
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [loadHistoryAndCounts]);

  const handleSelectCategory = (categoryName: string, shouldScroll = true) => {
    setSelectedCategory(categoryName);
    if (shouldScroll && tracksSectionRef.current) {
      tracksSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearchQuery(searchInput.trim());
    if (tracksSectionRef.current) {
      tracksSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setActiveSearchQuery("");
  };

  const handleTogglePreview = async (track: MusicTrack) => {
    if (!track.preview_url) return;

    if (playingUrl === track.preview_url && audioRef.current) {
      audioRef.current.pause();
      setPlayingUrl(null);
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(track.preview_url);
    audioRef.current = audio;
    audio.onended = () => setPlayingUrl(null);
    await audio.play();
    setPlayingUrl(track.preview_url);

    try {
      await recommendationService.logMusicInteraction({
        song_title: track.song_title,
        artist: track.artist,
        album_name: track.album_name,
        album_art: track.album_art,
        language: track.language,
        genre: track.genre,
        mood_category: track.mood_category,
        preview_url: track.preview_url,
        external_url: track.external_url,
        interaction_type: "played_preview",
      });
      loadHistoryAndCounts();
    } catch {
      // non-blocking
    }
  };

  const handleExternalClick = async (track: MusicTrack) => {
    try {
      await recommendationService.logMusicInteraction({
        song_title: track.song_title,
        artist: track.artist,
        album_name: track.album_name,
        album_art: track.album_art,
        language: track.language,
        genre: track.genre,
        mood_category: track.mood_category,
        preview_url: track.preview_url,
        external_url: track.external_url,
        interaction_type: "opened_external",
      });
      loadHistoryAndCounts();
    } catch {
      // non-blocking
    }
  };

  const activeMeta = CATEGORY_MAP[activeMoodCategory] || MUSIC_CATEGORIES[0];
  const featuredTrack = tracks[0] || null;
  const isFeaturedPlaying = Boolean(
    featuredTrack?.preview_url && playingUrl === featuredTrack.preview_url
  );

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-[0.22em] text-[#F07848] font-semibold">
            Telugu · Hindi · Tamil Soundscapes
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#44382F] mt-1 flex items-center gap-3">
            <Music2 className="w-8 h-8 text-[#244D3B]" />
            Music Discovery
          </h1>
          <p className="text-sm text-[#44382F]/75 mt-1.5 max-w-2xl">
            Curated strictly in <span className="font-semibold text-[#244D3B]">Telugu, Hindi &amp; Tamil</span>,
            matched to your <span className="font-semibold text-[#F07848]">{activeMoodCategory}</span> mood
            {detectedExpression
              ? ` (from your recent check-in cue: ${detectedExpression})`
              : ""}
            .
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleSelectCategory("Auto", false)}
          className={`self-start px-5 py-2.5 rounded-full text-xs font-medium border transition inline-flex items-center gap-2 ${
            selectedCategory === "Auto"
              ? "bg-[#244D3B] border-[#244D3B] text-[#FFF9F0] shadow-sm"
              : "bg-[#FFF9F0] border-[#44382F]/15 text-[#44382F] hover:border-[#F07848]"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-[#D8E65B]" />
          Auto Mood-Matched
        </button>
      </div>

      {/* 1. Featured 16:9 Mood Showcase Stage */}
      <section className="editorial-card rounded-5xl p-5 sm:p-8 grid lg:grid-cols-12 gap-7 items-center overflow-hidden relative">
        <div className="lg:col-span-5">
          <div className="relative aspect-video rounded-3xl overflow-hidden shadow-editorial border border-[#44382F]/10">
            <img
              src={activeMeta.image}
              alt={`${activeMeta.name} mood visual`}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1A1410]/80 via-[#1A1410]/20 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4">
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#D8E65B] font-semibold">
                Active Mood Playlist
              </span>
              <p className="font-serif text-xl sm:text-2xl font-semibold text-[#FFF9F0] mt-0.5">
                {activeMeta.playlistName}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-3 py-1 rounded-full bg-[#244D3B] text-[#FFF9F0] text-xs font-medium">
              {selectedCategory === "Auto"
                ? `Personalized · ${activeMoodCategory}`
                : activeMoodCategory}
            </span>
            <span className="px-3 py-1 rounded-full bg-[#F4EBDD] border border-[#44382F]/12 text-[#44382F] text-xs font-medium inline-flex items-center gap-1.5">
              <Globe2 className="w-3.5 h-3.5 text-[#F07848]" />
              {selectedLanguage}
            </span>
            <span className="text-xs text-[#44382F]/65">
              {tracks.length} verified song{tracks.length === 1 ? "" : "s"}
            </span>
          </div>

          <div>
            <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-[#44382F]">
              {activeMeta.playlistName}
            </h2>
            <p className="text-sm text-[#44382F]/75 mt-1.5 max-w-xl">
              {activeMeta.subtitle}. Every track includes verified language metadata, official
              album artwork, and 30-second audio previews when supported.
            </p>
          </div>

          {featuredTrack && (
            <div className="p-4 rounded-3xl bg-[#F4EBDD]/75 border border-[#44382F]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-16 h-16 shrink-0">
                  <SongThumbnail
                    src={featuredTrack.album_art}
                    alt={`${featuredTrack.song_title} official cover`}
                    title={featuredTrack.song_title}
                    genre={featuredTrack.language || featuredTrack.genre}
                    accent={activeMeta.accent}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase tracking-wider text-[#F07848] font-semibold">
                      Lead Track
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-semibold ${
                        (LANGUAGE_STYLES[featuredTrack.language] || { bg: "bg-[#244D3B]" }).bg
                      } text-[#FFF9F0]`}
                    >
                      {featuredTrack.language}
                    </span>
                  </div>
                  <p className="font-serif text-lg font-semibold text-[#44382F] truncate">
                    {featuredTrack.song_title}
                  </p>
                  <p className="text-xs text-[#44382F]/70 truncate">
                    {featuredTrack.artist}
                    {featuredTrack.album_name ? ` · ${featuredTrack.album_name}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {featuredTrack.preview_url && (
                  <button
                    type="button"
                    onClick={() => handleTogglePreview(featuredTrack)}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-medium transition ${
                      isFeaturedPlaying
                        ? "bg-[#F07848] text-[#FFF9F0]"
                        : "bg-[#244D3B] hover:bg-[#F07848] text-[#FFF9F0]"
                    }`}
                  >
                    {isFeaturedPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" /> Play Preview
                      </>
                    )}
                  </button>
                )}
                <a
                  href={featuredTrack.external_url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => handleExternalClick(featuredTrack)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FFF9F0] border border-[#44382F]/15 text-xs font-medium text-[#44382F] hover:border-[#F07848] transition"
                >
                  Open Track
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2. Explore by Mood (10 Unique 16:9 Mood Thumbnails) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#F07848] font-semibold">
              10 Emotional Moodscapes
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#44382F] mt-0.5">
              Explore by Mood
            </h2>
          </div>
          <span className="text-xs text-[#44382F]/60">
            Select a mood thumbnail to switch Telugu, Hindi &amp; Tamil songs
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
          {MUSIC_CATEGORIES.map((cat) => (
            <CategoryCard
              key={cat.name}
              category={cat}
              selected={activeMoodCategory === cat.name}
              songCount={categoryCounts[cat.name]}
              onSelect={(name) => handleSelectCategory(name, true)}
            />
          ))}
        </div>
      </section>

      {/* 3. Language Filter + Music Search + Recommended Songs */}
      <section ref={tracksSectionRef} className="space-y-5 scroll-mt-24">
        <div className="editorial-card rounded-4xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] uppercase tracking-[0.22em] text-[#F07848] font-semibold">
                Strict Telugu · Hindi · Tamil Catalog
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#44382F] mt-0.5">
                {activeSearchQuery
                  ? `Search Results for “${activeSearchQuery}”`
                  : `${activeMoodCategory} — Recommended Songs`}
              </h2>
            </div>

            {/* Music Search Input */}
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full lg:w-96">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#44382F]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search Telugu, Hindi, or Tamil songs..."
                  className="w-full pl-9 pr-8 py-2.5 rounded-full bg-[#F4EBDD]/75 border border-[#44382F]/15 text-xs text-[#44382F] placeholder:text-[#44382F]/45 focus:outline-none focus:border-[#244D3B]"
                />
                {(searchInput || activeSearchQuery) && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#44382F]/55 hover:text-[#44382F]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-full bg-[#244D3B] hover:bg-[#F07848] text-[#FFF9F0] text-xs font-medium transition shrink-0"
              >
                Search
              </button>
            </form>
          </div>

          {/* Language Filter Pills + Source Info */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-[#44382F]/10">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Language filter">
              {MUSIC_LANGUAGES.map((lang) => {
                const active = selectedLanguage === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setSelectedLanguage(lang)}
                    className={`px-4 py-1.5 rounded-full text-xs font-medium border transition ${
                      active
                        ? "bg-[#244D3B] border-[#244D3B] text-[#FFF9F0] shadow-sm"
                        : "bg-[#FFF9F0] border-[#44382F]/15 text-[#44382F] hover:border-[#F07848]"
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>

            {sourceNote && (
              <div className="text-xs text-[#44382F]/65 flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-[#F07848] shrink-0" />
                <span>{sourceNote}</span>
              </div>
            )}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="editorial-card rounded-4xl p-4 space-y-3">
                <div className="aspect-square rounded-3xl bg-[#E6D7C3] animate-pulse" />
                <div className="h-4 w-3/4 rounded bg-[#E6D7C3] animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-[#E6D7C3] animate-pulse" />
              </div>
            ))}
          </div>
        ) : tracks.length === 0 ? (
          <div className="editorial-card rounded-4xl p-8 text-center space-y-2 text-sm text-[#44382F]/75">
            <p className="font-medium text-[#44382F]">
              No verified {selectedLanguage} songs found
              {activeSearchQuery ? ` for “${activeSearchQuery}”` : ` in ${activeMoodCategory}`}.
            </p>
            <p className="text-xs text-[#44382F]/60">
              Only verified Telugu, Hindi, and Tamil songs are shown; English and unverified tracks are excluded.
            </p>
            {activeSearchQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="mt-2 px-4 py-2 rounded-full bg-[#244D3B] text-[#FFF9F0] text-xs font-medium"
              >
                Reset Search
              </button>
            )}
          </div>
        ) : (
          <motion.div
            key={`${activeMoodCategory}-${selectedLanguage}-${activeSearchQuery}`}
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
          >
            {tracks.map((track) => (
              <SongCard
                key={`${track.language}-${track.song_title}-${track.artist}`}
                track={track}
                isPlaying={Boolean(track.preview_url && playingUrl === track.preview_url)}
                accent={activeMeta.accent}
                onTogglePreview={handleTogglePreview}
                onExternalClick={handleExternalClick}
              />
            ))}
          </motion.div>
        )}
      </section>

      {/* 4. Recently Played */}
      <section className="editorial-card rounded-5xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#244D3B] font-semibold">
              Listening History
            </span>
            <h2 className="font-serif text-2xl font-semibold text-[#44382F] mt-0.5 flex items-center gap-2">
              <Headphones className="w-5 h-5 text-[#F07848]" />
              Recently Played &amp; Opened
            </h2>
          </div>
          <span className="text-xs text-[#44382F]/60">
            {recentlyPlayed.length} recent interaction{recentlyPlayed.length === 1 ? "" : "s"}
          </span>
        </div>

        {recentlyPlayed.length === 0 ? (
          <div className="p-6 rounded-3xl bg-[#F4EBDD]/55 border border-[#44382F]/10 text-xs text-[#44382F]/70 flex items-center gap-3">
            <Disc3 className="w-5 h-5 text-[#F07848] shrink-0" />
            <span>
              Play any 30-second preview or open a track link above and your recent listening history
              will appear here automatically.
            </span>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentlyPlayed.map((item) => {
              const isPlaying = Boolean(item.preview_url && playingUrl === item.preview_url);
              const meta = CATEGORY_MAP[item.mood_category];
              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-3xl bg-[#F4EBDD]/60 border border-[#44382F]/10 flex items-center gap-3 hover:border-[#F07848]/45 transition"
                >
                  <div className="w-14 h-14 shrink-0">
                    <SongThumbnail
                      src={item.album_art}
                      alt={item.song_title}
                      title={item.song_title}
                      genre={item.language || item.genre || item.mood_category}
                      accent={meta?.accent}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#44382F] truncate">
                      {item.song_title}
                    </p>
                    <p className="text-[11px] text-[#44382F]/65 truncate">{item.artist}</p>
                    <p className="text-[10px] text-[#244D3B] mt-0.5 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {item.mood_category}
                      {item.language ? ` · ${item.language}` : ""}
                    </p>
                  </div>
                  {item.preview_url ? (
                    <button
                      type="button"
                      onClick={() =>
                        handleTogglePreview({
                          song_title: item.song_title,
                          artist: item.artist,
                          album_art: item.album_art,
                          language: item.language || "",
                          genre: item.genre || item.mood_category,
                          mood_category: item.mood_category,
                          preview_url: item.preview_url,
                          external_url: item.external_url || "#",
                          source: "history",
                        })
                      }
                      className="p-2 rounded-full bg-[#244D3B] text-[#FFF9F0] hover:bg-[#F07848] transition shrink-0"
                      title={isPlaying ? "Pause" : "Play preview"}
                    >
                      {isPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                    </button>
                  ) : item.external_url ? (
                    <a
                      href={item.external_url}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 rounded-full bg-[#FFF9F0] border border-[#44382F]/12 text-[#44382F] hover:text-[#F07848] shrink-0"
                      title="Open streaming link"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
