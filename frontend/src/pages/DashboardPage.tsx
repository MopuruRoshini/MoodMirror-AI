import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  ArrowRight,
  Camera,
  CheckCircle2,
  ExternalLink,
  MessageCircleHeart,
  Music2,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import {
  activityService,
  analyticsService,
  companionService,
  emotionService,
  recommendationService,
} from "../services/api";
import {
  ActivitySuggestion,
  AnalyticsSummary,
  MoodRecord,
  MusicTrack,
  TrendPoint,
} from "../types";
import { AnimatedCounter } from "../components/ui/AnimatedCounter";
import { MoodBadge, MOOD_DOT_COLORS } from "../components/ui/MoodBadge";
import { EmotionOrbCanvas } from "../components/three/EmotionOrbCanvas";
import { SongThumbnail } from "../components/music/SongCard";
import { cardItem, staggerContainer } from "../animations/variants";

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [weekly, setWeekly] = useState<TrendPoint[]>([]);
  const [history, setHistory] = useState<MoodRecord[]>([]);
  const [motivation, setMotivation] = useState<{
    message: string;
    expression: string;
    ai_mode: string;
  } | null>(null);
  const [activities, setActivities] = useState<ActivitySuggestion[]>([]);
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [completedTitles, setCompletedTitles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [sumRes, weekRes, histRes, motRes, actRes, musRes] = await Promise.all([
        analyticsService.summary(),
        analyticsService.weekly(),
        emotionService.history({ limit: 20 }),
        companionService.motivation(),
        recommendationService.activities(),
        recommendationService.music(),
      ]);
      setSummary(sumRes);
      setWeekly(weekRes);
      setHistory(histRes);
      setMotivation(motRes);
      setActivities(actRes.activities || []);
      setTracks(musRes.tracks || []);
    } catch {
      // handled per widget
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleCompleteActivity = async (item: ActivitySuggestion) => {
    try {
      await activityService.complete({
        activity_name: item.title,
        description: item.description,
        category: item.category,
        duration: item.duration,
        suggested_mood: item.suggested_mood,
      });
      setCompletedTitles((prev) => [...prev, item.title]);
      const sumRes = await analyticsService.summary();
      setSummary(sumRes);
    } catch {
      // ignore
    }
  };

  const firstName = user?.name?.split(" ")[0] || "Friend";

  const latestEstimated = useMemo(
    () => history.find((r) => r.source === "webcam" || r.source === "webcam_temporal"),
    [history]
  );
  const latestSelfReported = useMemo(
    () =>
      history.find(
        (r) => r.source === "manual" || r.source === "self_reported" || r.source === "user_corrected"
      ),
    [history]
  );

  const activeMood = summary?.latest_expression || "Neutral";
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayCheckInsCount = useMemo(
    () =>
      history.filter((r) => new Date(r.recorded_at).toISOString().slice(0, 10) === todayIso)
        .length,
    [history, todayIso]
  );

  return (
    <div className="space-y-8">
      {/* Immersive Asymmetric Editorial Hero */}
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="editorial-card rounded-5xl p-7 sm:p-10 grid lg:grid-cols-12 gap-8 items-center relative overflow-hidden"
      >
        {/* Subtle decorative warm blob */}
        <div className="pointer-events-none absolute -top-24 -left-16 w-72 h-72 rounded-full bg-[#D8E65B]/25 blur-3xl" />

        <div className="lg:col-span-7 space-y-6 relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F4EBDD] border border-[#44382F]/10 text-xs font-medium text-[#244D3B]">
            <Sparkles className="w-3.5 h-3.5 text-[#F07848]" />
            Daily Living Moodscape
          </div>

          <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.06] tracking-tight text-[#44382F]">
            Hello, <span className="italic text-[#F07848]">{firstName}</span>. Let&apos;s check in
            with yourself.
          </h1>

          {/* Latest Estimated vs User-Reported Pills */}
          <div className="flex flex-wrap gap-3">
            <div className="px-4 py-2.5 rounded-2xl bg-[#F4EBDD]/75 border border-[#44382F]/10 flex items-center gap-2.5">
              <span className="text-[11px] uppercase tracking-wider text-[#44382F]/60">
                Estimated Expression
              </span>
              {latestEstimated ? (
                <MoodBadge
                  mood={latestEstimated.expression}
                  confidence={latestEstimated.confidence}
                />
              ) : summary?.latest_expression ? (
                <MoodBadge
                  mood={summary.latest_expression}
                  confidence={summary.latest_confidence}
                />
              ) : (
                <span className="text-xs text-[#44382F]/60">Not scanned yet</span>
              )}
            </div>

            <div className="px-4 py-2.5 rounded-2xl bg-[#F4EBDD]/75 border border-[#44382F]/10 flex items-center gap-2.5">
              <span className="text-[11px] uppercase tracking-wider text-[#44382F]/60">
                User-Reported Mood
              </span>
              {latestSelfReported ? (
                <MoodBadge mood={latestSelfReported.expression} />
              ) : (
                <span className="text-xs text-[#44382F]/60">None logged</span>
              )}
            </div>
          </div>

          {/* Personalized AI Message */}
          <div className="p-5 rounded-3xl bg-[#FFF9F0] border border-[#44382F]/12 shadow-sm">
            <p className="text-[11px] uppercase tracking-widest text-[#244D3B] font-semibold mb-1.5">
              Personalized Reflection
            </p>
            <p className="font-serif italic text-base text-[#44382F]/90 leading-relaxed">
              “
              {motivation?.message ||
                "Take a slow breath and explore how your outward expression and inner energy align today."}
              ”
            </p>
          </div>

          <div className="flex flex-wrap gap-3.5 pt-1">
            <Link
              to="/studio"
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-[#244D3B] hover:bg-[#F07848] text-[#FFF9F0] text-sm font-medium transition shadow-sm"
            >
              <Camera className="w-4 h-4" />
              Start Mood Check
            </Link>
            <Link
              to="/companion"
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-[#F4EBDD] hover:bg-[#D8E65B]/45 border border-[#44382F]/15 text-[#44382F] text-sm font-medium transition"
            >
              <MessageCircleHeart className="w-4 h-4 text-[#F07848]" />
              Talk to AI Companion
            </Link>
          </div>
        </div>

        {/* Large Interactive 3D Emotional Sculpture */}
        <div className="lg:col-span-5 flex flex-col items-center relative">
          <div className="w-full rounded-4xl bg-gradient-to-b from-[#F4EBDD]/70 to-[#FFF9F0] border border-[#44382F]/10 p-4">
            <EmotionOrbCanvas mood={activeMood} className="w-full h-72 sm:h-80" showCaption />
          </div>
          <p className="text-xs text-[#44382F]/60 mt-2.5">
            3D sculpture morphs dynamically with your latest expression ({activeMood})
          </p>
        </div>
      </motion.section>

      {/* Asymmetrical Editorial Row 1: Today's Check-Ins + Weekly Mood Journey + Expression Distribution */}
      <motion.section
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="grid lg:grid-cols-12 gap-6 items-stretch"
      >
        {/* Left Tall Monolith: Today's Check-Ins & Score */}
        <motion.div
          variants={cardItem}
          className="lg:col-span-3 rounded-4xl bg-[#244D3B] text-[#FFF9F0] p-7 flex flex-col justify-between shadow-editorial"
        >
          <div className="space-y-2">
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#D8E65B] font-semibold">
              Today&apos;s Pulse
            </span>
            <p className="font-display text-5xl font-bold mt-2">
              <AnimatedCounter value={todayCheckInsCount} />
            </p>
            <p className="text-sm text-[#FFF9F0]/80">
              check-in{todayCheckInsCount === 1 ? "" : "s"} saved today
            </p>
          </div>

          <div className="pt-6 border-t border-[#FFF9F0]/15 space-y-3">
            <div className="flex justify-between text-xs">
              <span className="text-[#FFF9F0]/70">Today&apos;s Expression Cue</span>
              <span className="font-mono font-semibold text-[#D8E65B]">
                {summary?.today_mood_score !== null && summary?.today_mood_score !== undefined
                  ? `${summary.today_mood_score}/100`
                  : "—"}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[#FFF9F0]/70">Total Saved</span>
              <span className="font-mono font-semibold">{summary?.total_check_ins || 0}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[#FFF9F0]/70">Completed Resets</span>
              <span className="font-mono font-semibold">{summary?.activities_completed || 0}</span>
            </div>
          </div>
        </motion.div>

        {/* Center Wide: Weekly Mood Journey */}
        <motion.div
          variants={cardItem}
          className="lg:col-span-5 editorial-card rounded-4xl p-6 sm:p-7 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#44382F]">
                Weekly Mood Journey
              </h2>
              <p className="text-xs text-[#44382F]/60">7-day expression-derived wellness rhythm</p>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-medium text-[#F07848] hover:underline flex items-center gap-1"
            >
              Analytics <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weekly}>
                <defs>
                  <linearGradient id="warmJourneyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F07848" stopOpacity={0.42} />
                    <stop offset="95%" stopColor="#D8E65B" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" stroke="#8C7868" fontSize={12} tickLine={false} />
                <YAxis domain={[0, 100]} stroke="#8C7868" fontSize={12} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFF9F0",
                    border: "1px solid rgba(68,56,47,0.16)",
                    borderRadius: "16px",
                    color: "#44382F",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="average_score"
                  name="Wellness Cue"
                  stroke="#244D3B"
                  strokeWidth={2.5}
                  fill="url(#warmJourneyGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Right: Expression Distribution */}
        <motion.div
          variants={cardItem}
          className="lg:col-span-4 editorial-card rounded-4xl p-6 sm:p-7 flex flex-col justify-between"
        >
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#44382F]">
              Expression Palette
            </h2>
            <p className="text-xs text-[#44382F]/60">Share across saved check-ins</p>
          </div>
          {summary && summary.expression_distribution.length > 0 ? (
            <div className="flex items-center gap-3 mt-2">
              <div className="w-1/2 h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.expression_distribution}
                      dataKey="count"
                      nameKey="expression"
                      innerRadius={38}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {summary.expression_distribution.map((entry) => (
                        <Cell
                          key={entry.expression}
                          fill={MOOD_DOT_COLORS[entry.expression] || "#8C7868"}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFF9F0",
                        border: "1px solid rgba(68,56,47,0.16)",
                        borderRadius: "14px",
                        fontSize: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-1/2 space-y-2">
                {summary.expression_distribution.slice(0, 5).map((d) => (
                  <div key={d.expression} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-[#44382F]">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: MOOD_DOT_COLORS[d.expression] || "#8C7868" }}
                      />
                      {d.expression}
                    </span>
                    <span className="font-mono text-[#44382F]/65">{d.percentage}%</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-[#44382F]/60">
              Complete a check-in in{" "}
              <Link to="/studio" className="text-[#F07848] font-medium underline">
                Emotion Studio
              </Link>{" "}
              to paint your palette.
            </div>
          )}
        </motion.div>
      </motion.section>

      {/* Asymmetrical Row 2: Personalized Music (5) + Recommended Activities & Recent Mood History (7) */}
      <section className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Personalized Music */}
        <div className="lg:col-span-5 editorial-card rounded-4xl p-6 sm:p-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-semibold text-[#44382F] flex items-center gap-2">
              <Music2 className="w-5 h-5 text-[#F07848]" />
              Soundscapes for You
            </h2>
            <Link to="/music" className="text-xs font-medium text-[#244D3B] hover:underline">
              Explore all →
            </Link>
          </div>

          <div className="space-y-3">
            {tracks.slice(0, 3).map((track) => (
              <div
                key={`${track.song_title}-${track.artist}`}
                className="p-3.5 rounded-3xl bg-[#F4EBDD]/65 border border-[#44382F]/10 flex items-center gap-3.5 hover:border-[#F07848]/40 transition"
              >
                <div className="w-14 h-14 shrink-0">
                  <SongThumbnail
                    src={track.album_art}
                    alt={`${track.song_title} official cover`}
                    title={track.song_title}
                    genre={track.language || track.genre}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#44382F] truncate">
                    {track.song_title}
                  </p>
                  <p className="text-xs text-[#44382F]/65 truncate">
                    {track.artist} · {track.language} · {track.mood_category}
                  </p>
                </div>
                <a
                  href={track.external_url}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2.5 rounded-full bg-[#FFF9F0] border border-[#44382F]/12 text-[#244D3B] hover:bg-[#F07848] hover:text-[#FFF9F0] transition"
                  title="Open streaming link"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            ))}
          </div>
        </div>

        {/* Right 7 Cols: Recommended Activities + Recent Mood History stacked asymmetrically */}
        <div className="lg:col-span-7 space-y-6">
          <div className="editorial-card rounded-4xl p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold text-[#44382F] flex items-center gap-2">
                <Activity className="w-5 h-5 text-[#244D3B]" />
                Recommended Micro-Rituals
              </h2>
              <Link to="/activities" className="text-xs font-medium text-[#F07848] hover:underline">
                View all →
              </Link>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              {activities.slice(0, 4).map((act) => {
                const done = completedTitles.includes(act.title);
                return (
                  <div
                    key={act.title}
                    className="p-4 rounded-3xl bg-[#F4EBDD]/60 border border-[#44382F]/10 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-[#244D3B]">
                        {act.category} · {act.duration}
                      </span>
                      <p className="text-sm font-semibold text-[#44382F] mt-1">{act.title}</p>
                    </div>
                    <button
                      disabled={done}
                      onClick={() => handleCompleteActivity(act)}
                      className={`self-start px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                        done
                          ? "bg-[#D8E65B]/60 text-[#244D3B]"
                          : "bg-[#244D3B] text-[#FFF9F0] hover:bg-[#F07848]"
                      }`}
                    >
                      {done ? (
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                        </span>
                      ) : (
                        "Mark Complete"
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Mood History */}
          <div className="editorial-card rounded-4xl p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold text-[#44382F]">
                Recent Mood Journal
              </h2>
              <Link to="/history" className="text-xs font-medium text-[#244D3B] hover:underline">
                Open calendar →
              </Link>
            </div>
            {loading ? (
              <p className="text-xs text-[#44382F]/60">Loading mood entries...</p>
            ) : history.length > 0 ? (
              <div className="space-y-2.5">
                {history.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl bg-[#F4EBDD]/55 border border-[#44382F]/10 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <MoodBadge mood={item.expression} confidence={item.confidence} />
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#FFF9F0] text-[#44382F]/70 border border-[#44382F]/10">
                        {item.source === "user_corrected" || item.source === "self_reported"
                          ? "Self-reported"
                          : "Estimated cue"}
                      </span>
                    </div>
                    <div className="text-xs text-[#44382F]/60">
                      {new Date(item.recorded_at).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#44382F]/65">
                No check-ins saved yet. Entries are only saved when you grant explicit consent.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
