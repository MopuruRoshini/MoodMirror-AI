import React from "react";
import { motion } from "framer-motion";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = "md" }) => {
  const iconSize = size === "lg" ? "w-11 h-11" : size === "sm" ? "w-8 h-8" : "w-9 h-9";
  const textSize = size === "lg" ? "text-xl" : size === "sm" ? "text-base" : "text-lg";

  return (
    <div className="flex items-center gap-2.5 sm:gap-3 select-none">
      <motion.div
        whileHover={{ rotate: 10, scale: 1.06 }}
        transition={{ type: "spring", stiffness: 320, damping: 20 }}
        className={`${iconSize} shrink-0 rounded-full shadow-sm`}
      >
        <img
          src="/assets/logo.svg"
          alt="MoodMirror AI"
          className="w-full h-full block object-contain"
        />
      </motion.div>
      <div className="flex flex-col leading-none">
        <span className={`font-display font-bold tracking-tight text-[#44382F] ${textSize}`}>
          MoodMirror <span className="font-serif italic font-semibold text-[#F07848]">AI</span>
        </span>
        {size !== "sm" && (
          <span className="text-[10px] uppercase tracking-[0.2em] text-[#44382F]/60 mt-1">
            The Living Moodscape
          </span>
        )}
      </div>
    </div>
  );
};
