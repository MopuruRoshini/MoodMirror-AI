import React, { useState } from "react";
import { motion } from "framer-motion";
import { Disc3 } from "lucide-react";
import { MusicCategoryMeta } from "../../types";

interface CategoryCardProps {
  category: MusicCategoryMeta;
  selected: boolean;
  songCount?: number;
  onSelect: (categoryName: string) => void;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({
  category,
  selected,
  songCount,
  onSelect,
}) => {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  return (
    <motion.button
      type="button"
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.985 }}
      onClick={() => onSelect(category.name)}
      className={`group relative w-full aspect-video rounded-3xl overflow-hidden text-left transition-all border-2 ${
        selected
          ? "border-[#244D3B] ring-4 ring-[#F07848]/35 shadow-editorial-hover"
          : "border-[#FFF9F0] hover:border-[#F07848]/70 shadow-editorial"
      }`}
    >
      {/* 16:9 Mood Artwork */}
      {!errored ? (
        <img
          src={category.image}
          alt={`${category.name} mood artwork`}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
          className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center"
          style={{ backgroundColor: category.accent }}
        >
          <Disc3 className="w-10 h-10 text-[#FFF9F0]/85" />
        </div>
      )}

      {!loaded && !errored && (
        <div className="absolute inset-0 bg-[#EFE3D0] animate-pulse" />
      )}

      {/* Rich Gradient Scrim for legibility */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#1A1410]/90 via-[#1A1410]/30 to-[#1A1410]/10 transition-opacity group-hover:from-[#1A1410]/95" />

      {/* Top Badges */}
      <div className="absolute top-3 left-3.5 right-3.5 flex items-center justify-between gap-2">
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider backdrop-blur-md ${
            selected
              ? "bg-[#D8E65B] text-[#244D3B]"
              : "bg-[#FFF9F0]/88 text-[#44382F]"
          }`}
        >
          {songCount ?? category.defaultCount} songs
        </span>
        {selected && (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#244D3B] text-[#FFF9F0] shadow-sm">
            Active Mood
          </span>
        )}
      </div>

      {/* Bottom Title & Subtitle */}
      <div className="absolute bottom-0 left-0 right-0 p-3.5 sm:p-4">
        <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#FFF9F0] leading-tight drop-shadow-sm">
          {category.name}
        </h3>
        <p className="text-[11px] sm:text-xs text-[#FFF9F0]/85 mt-0.5 line-clamp-1 leading-snug">
          {category.subtitle}
        </p>
      </div>
    </motion.button>
  );
};
