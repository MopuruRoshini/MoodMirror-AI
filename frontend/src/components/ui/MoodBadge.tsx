import React from "react";

const MOOD_STYLES: Record<string, string> = {
  Happy: "bg-[#F07848]/15 text-[#B5461B] border-[#F07848]/35",
  Sad: "bg-[#6B93B8]/18 text-[#2B5378] border-[#6B93B8]/40",
  Angry: "bg-[#FF725E]/18 text-[#B8301E] border-[#FF725E]/45",
  Fearful: "bg-[#D98AB5]/20 text-[#7A355B] border-[#D98AB5]/45",
  Surprised: "bg-[#D8E65B]/35 text-[#495712] border-[#B4C431]/55",
  Disgusted: "bg-[#244D3B]/14 text-[#244D3B] border-[#244D3B]/35",
  Neutral: "bg-[#44382F]/10 text-[#44382F] border-[#44382F]/25",
};

export const MOOD_DOT_COLORS: Record<string, string> = {
  Happy: "#F07848",
  Sad: "#6B93B8",
  Angry: "#FF725E",
  Fearful: "#D98AB5",
  Surprised: "#C8D93B",
  Disgusted: "#244D3B",
  Neutral: "#8C7868",
};

export const MoodBadge: React.FC<{ mood: string; confidence?: number | null }> = ({
  mood,
  confidence,
}) => {
  const style = MOOD_STYLES[mood] || MOOD_STYLES.Neutral;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${style}`}
    >
      <span
        className="w-2 h-2 rounded-full"
        style={{ backgroundColor: MOOD_DOT_COLORS[mood] || "#8C7868" }}
      />
      <span>{mood}</span>
      {confidence !== undefined && confidence !== null && (
        <span className="opacity-75 font-mono">· {confidence.toFixed(0)}%</span>
      )}
    </span>
  );
};
