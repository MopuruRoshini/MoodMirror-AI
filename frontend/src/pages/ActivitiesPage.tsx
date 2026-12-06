import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Activity, CheckCircle2, Clock, Sparkles } from "lucide-react";
import { activityService, recommendationService } from "../services/api";
import { ActivityRecord, ActivitySuggestion } from "../types";
import { MoodBadge } from "../components/ui/MoodBadge";
import { cardItem, staggerContainer } from "../animations/variants";

const MOOD_FILTERS = ["Auto", "Happy", "Sad", "Angry", "Fearful", "Surprised", "Disgusted", "Neutral"];

const CategoryIllustration: React.FC<{ category: string }> = ({ category }) => {
  const c = category.toLowerCase();
  if (c.includes("mind")) {
    return (
      <svg viewBox="0 0 80 80" className="w-12 h-12 shrink-0">
        <circle cx="40" cy="40" r="34" fill="#D8E65B" fillOpacity="0.45" />
        <circle cx="40" cy="40" r="20" fill="#244D3B" fillOpacity="0.85" />
        <circle cx="40" cy="40" r="8" fill="#FFF9F0" />
      </svg>
    );
  }
  if (c.includes("move")) {
    return (
      <svg viewBox="0 0 80 80" className="w-12 h-12 shrink-0">
        <rect x="8" y="8" width="64" height="64" rx="24" fill="#F07848" fillOpacity="0.22" />
        <path
          d="M18 48C28 24 52 56 62 30"
          stroke="#F07848"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 80 80" className="w-12 h-12 shrink-0">
      <circle cx="40" cy="40" r="34" fill="#D98AB5" fillOpacity="0.25" />
      <path
        d="M40 16C48 28 58 34 58 46C58 55.9 49.9 64 40 64C30.1 64 22 55.9 22 46C22 34 32 28 40 16Z"
        fill="#244D3B"
        fillOpacity="0.85"
      />
    </svg>
  );
};

export const ActivitiesPage: React.FC = () => {
  const [selectedMood, setSelectedMood] = useState("Auto");
  const [targetMood, setTargetMood] = useState("Neutral");
  const [suggestions, setSuggestions] = useState<ActivitySuggestion[]>([]);
  const [history, setHistory] = useState<ActivityRecord[]>([]);
  const [completingTitle, setCompletingTitle] = useState<string | null>(null);
  const [justCompleted, setJustCompleted] = useState<string | null>(null);

  const loadAll = async (moodFilter: string) => {
    try {
      const [recRes, histRes] = await Promise.all([
        recommendationService.activities(moodFilter === "Auto" ? undefined : { mood: moodFilter }),
        activityService.history(),
      ]);
      setTargetMood(recRes.target_mood);
      setSuggestions(recRes.activities || []);
      setHistory(histRes || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAll(selectedMood);
  }, [selectedMood]);

  const handleComplete = async (item: ActivitySuggestion) => {
    setCompletingTitle(item.title);
    try {
      const created = await activityService.complete({
        activity_name: item.title,
        description: item.description,
        category: item.category,
        duration: item.duration,
        suggested_mood: item.suggested_mood,
      });
      setHistory((prev) => [created, ...prev]);
      setJustCompleted(item.title);
      setTimeout(() => setJustCompleted(null), 1600);
    } finally {
      setCompletingTitle(null);
    }
  };

  return (
    <div className="space-y-7">
      <div>
        <span className="text-xs uppercase tracking-[0.22em] text-[#244D3B] font-semibold">
          Restorative Rituals
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#44382F] mt-1 flex items-center gap-3">
          <Activity className="w-8 h-8 text-[#F07848]" />
          Personalized Activities
        </h1>
        <p className="text-sm text-[#44382F]/70 mt-1">
          Practical resets tuned for{" "}
          <span className="font-semibold text-[#244D3B]">{targetMood}</span>.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {MOOD_FILTERS.map((m) => (
          <button
            key={m}
            onClick={() => setSelectedMood(m)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium border transition ${
              selectedMood === m
                ? "bg-[#244D3B] border-[#244D3B] text-[#FFF9F0]"
                : "bg-[#FFF9F0] border-[#44382F]/12 text-[#44382F]/80 hover:border-[#F07848]"
            }`}
          >
            {m === "Auto" ? "Auto (Latest Mood)" : m}
          </button>
        ))}
      </div>

      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6"
      >
        {suggestions.map((act) => {
          const isJustDone = justCompleted === act.title;
          return (
            <motion.div
              key={act.title}
              variants={cardItem}
              whileHover={{ y: -4 }}
              className="editorial-card editorial-card-hover rounded-4xl p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <CategoryIllustration category={act.category} />
                  <div className="flex flex-col items-end gap-1.5">
                    <span className="text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#F4EBDD] text-[#244D3B] font-semibold">
                      {act.category}
                    </span>
                    <span className="text-xs text-[#44382F]/65 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#F07848]" />
                      {act.duration}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="font-serif text-xl font-semibold text-[#44382F]">{act.title}</h3>
                  <p className="text-xs sm:text-sm text-[#44382F]/75 leading-relaxed mt-1.5">
                    {act.description}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#44382F]/10 flex items-center justify-between gap-2">
                <MoodBadge mood={act.suggested_mood} />
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  onClick={() => handleComplete(act)}
                  disabled={completingTitle === act.title}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition ${
                    isJustDone
                      ? "bg-[#D8E65B] text-[#244D3B]"
                      : "bg-[#244D3B] hover:bg-[#F07848] text-[#FFF9F0]"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {completingTitle === act.title
                    ? "Saving..."
                    : isJustDone
                    ? "Logged!"
                    : "Complete"}
                </motion.button>
              </div>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Completed Rituals Log */}
      <div className="editorial-card rounded-5xl p-6 sm:p-8 space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-[#44382F] flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#F07848]" />
          Completed Rituals ({history.length})
        </h2>

        {history.length === 0 ? (
          <p className="text-xs text-[#44382F]/65">
            Complete any ritual above to build your personal wellness log.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {history.slice(0, 12).map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-3xl bg-[#F4EBDD]/60 border border-[#244D3B]/15 flex items-start justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[#44382F]">{item.activity_name}</p>
                  <p className="text-xs text-[#44382F]/65 mt-0.5">
                    {item.category} · {item.duration}
                  </p>
                  {item.completed_at && (
                    <p className="text-[11px] text-[#44382F]/50 mt-1">
                      {new Date(item.completed_at).toLocaleString()}
                    </p>
                  )}
                </div>
                <CheckCircle2 className="w-4 h-4 text-[#244D3B] shrink-0 mt-0.5" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
