import React, { useState } from "react";
import { motion } from "framer-motion";
import { Disc3, ExternalLink, Pause, Play } from "lucide-react";
import { MusicTrack } from "../../types";
import { LANGUAGE_STYLES } from "../../data/musicCategories";
import { cardItem } from "../../animations/variants";

interface SongThumbnailProps {
  src?: string | null;
  alt: string;
  title: string;
  genre: string;
  accent?: string;
}

export const SongThumbnail: React.FC<SongThumbnailProps> = ({
  src,
  alt,
  title,
  genre,
  accent = "#244D3B",
}) => {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  const hasValidSrc = Boolean(src) && !errored;

  return (
    <div className="relative w-full aspect-square rounded-3xl overflow-hidden bg-[#EFE3D0] border border-[#44382F]/10">
      {hasValidSrc ? (
        <>
          {!loaded && <div className="absolute inset-0 bg-[#E6D7C3] animate-pulse" />}
          <img
            src={src!}
            alt={alt}
            loading="lazy"
            onLoad={() => setLoaded(true)}
            onError={() => setErrored(true)}
            className={`w-full h-full object-cover transition-all duration-500 group-hover:scale-105 ${
              loaded ? "opacity-100" : "opacity-0"
            }`}
          />
        </>
      ) : (
        <div
          className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-[#FFF9F0]"
          style={{
            background: `linear-gradient(135deg, ${accent} 0%, #44382F 100%)`,
          }}
        >
          <Disc3 className="w-10 h-10 opacity-85 mb-2" />
          <p className="font-serif text-sm font-semibold line-clamp-2">{title}</p>
          <span className="text-[10px] uppercase tracking-wider opacity-75 mt-1">{genre}</span>
        </div>
      )}
    </div>
  );
};

interface SongCardProps {
  track: MusicTrack;
  isPlaying: boolean;
  accent?: string;
  onTogglePreview: (track: MusicTrack) => void;
  onExternalClick: (track: MusicTrack) => void;
}

export const SongCard: React.FC<SongCardProps> = ({
  track,
  isPlaying,
  accent,
  onTogglePreview,
  onExternalClick,
}) => {
  const langStyle = LANGUAGE_STYLES[track.language] || {
    bg: "bg-[#244D3B]",
    text: "text-[#FFF9F0]",
  };

  return (
    <motion.div
      variants={cardItem}
      className="group editorial-card editorial-card-hover rounded-4xl p-4 flex flex-col justify-between space-y-4"
    >
      <div className="space-y-3.5">
        <div className="relative">
          <SongThumbnail
            src={track.album_art}
            alt={`${track.song_title} by ${track.artist} official artwork`}
            title={track.song_title}
            genre={track.language || track.genre}
            accent={accent}
          />

          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
            <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[#FFF9F0]/92 text-[#44382F] shadow-sm">
              {track.mood_category}
            </span>
            {track.language && (
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-semibold shadow-sm ${langStyle.bg} ${langStyle.text}`}
              >
                {track.language}
              </span>
            )}
          </div>

          {track.preview_url && (
            <button
              type="button"
              onClick={() => onTogglePreview(track)}
              aria-label={isPlaying ? `Pause ${track.song_title}` : `Play ${track.song_title} preview`}
              className={`absolute bottom-3 right-3 w-11 h-11 rounded-full flex items-center justify-center shadow-md transition-transform group-hover:scale-105 ${
                isPlaying
                  ? "bg-[#F07848] text-[#FFF9F0]"
                  : "bg-[#244D3B] hover:bg-[#F07848] text-[#FFF9F0]"
              }`}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
          )}
        </div>

        <div className="px-1 space-y-0.5">
          <h3 className="font-serif text-lg font-semibold text-[#44382F] line-clamp-1">
            {track.song_title}
          </h3>
          <p className="text-xs font-medium text-[#44382F]/80 line-clamp-1">{track.artist}</p>
          {track.album_name && (
            <p className="text-[11px] text-[#44382F]/60 line-clamp-1">
              Album · {track.album_name}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 pt-1">
        {track.preview_url ? (
          <button
            type="button"
            onClick={() => onTogglePreview(track)}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition ${
              isPlaying
                ? "bg-[#F07848] text-[#FFF9F0]"
                : "bg-[#244D3B] hover:bg-[#F07848] text-[#FFF9F0]"
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Playing
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> 30s Preview
              </>
            )}
          </button>
        ) : (
          <span className="flex-1 text-center px-3 py-2 rounded-full bg-[#F4EBDD] border border-[#44382F]/12 text-[11px] text-[#44382F]/60">
            Streaming Link
          </span>
        )}

        <a
          href={track.external_url}
          target="_blank"
          rel="noreferrer"
          onClick={() => onExternalClick(track)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F4EBDD] hover:bg-[#D8E65B]/55 border border-[#44382F]/12 text-xs font-medium text-[#44382F] transition"
        >
          Stream
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </motion.div>
  );
};
