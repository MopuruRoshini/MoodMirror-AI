import React, { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, CheckCircle2, Music2, ScanFace, ShieldAlert } from "lucide-react";
import { analyticsService } from "../services/api";
import { AnalyticsSummary, TrendPoint } from "../types";
import { AnimatedCounter } from "../components/ui/AnimatedCounter";
import { MOOD_DOT_COLORS } from "../components/ui/MoodBadge";

export const AnalyticsPage: React.FC = () => {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [weekly, setWeekly] = useState<TrendPoint[]>([]);
  const [monthly, setMonthly] = useState<TrendPoint[]>([]);

  useEffect(() => {
    Promise.all([
      analyticsService.summary(),
      analyticsService.weekly(),
      analyticsService.monthly(),
    ])
      .then(([s, w, m]) => {
        setSummary(s);
        setWeekly(w);
        setMonthly(m);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-7">
      <div>
        <span className="text-xs uppercase tracking-[0.22em] text-[#244D3B] font-semibold">
          Patterns &amp; Rhythms
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#44382F] mt-1 flex items-center gap-3">
          <BarChart3 className="w-8 h-8 text-[#F07848]" />
          Mood Analytics &amp; Insights
        </h1>
        <p className="text-sm text-[#44382F]/70 mt-1">
          Visual trends across your saved check-ins, restorative rituals, and soundscapes.
        </p>
      </div>

      {/* Editorial KPI Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="rounded-4xl bg-[#244D3B] text-[#FFF9F0] p-6 shadow-editorial">
          <div className="flex items-center justify-between text-xs text-[#FFF9F0]/75">
            <span>Total Check-Ins</span>
            <ScanFace className="w-4 h-4 text-[#D8E65B]" />
          </div>
          <p className="font-display text-4xl font-bold mt-2">
            <AnimatedCounter value={summary?.total_check_ins || 0} />
          </p>
        </div>

        <div className="editorial-card rounded-4xl p-6">
          <div className="flex items-center justify-between text-xs text-[#44382F]/65">
            <span>Most Frequent Expression</span>
            <BarChart3 className="w-4 h-4 text-[#F07848]" />
          </div>
          <p className="font-serif text-3xl font-semibold text-[#F07848] mt-2">
            {summary?.most_frequent_expression || "—"}
          </p>
        </div>

        <div className="editorial-card rounded-4xl p-6">
          <div className="flex items-center justify-between text-xs text-[#44382F]/65">
            <span>Activities Completed</span>
            <CheckCircle2 className="w-4 h-4 text-[#244D3B]" />
          </div>
          <p className="font-display text-4xl font-bold text-[#244D3B] mt-2">
            <AnimatedCounter value={summary?.activities_completed || 0} />
          </p>
        </div>

        <div className="editorial-card rounded-4xl p-6">
          <div className="flex items-center justify-between text-xs text-[#44382F]/65">
            <span>Music Interactions</span>
            <Music2 className="w-4 h-4 text-[#D98AB5]" />
          </div>
          <p className="font-display text-4xl font-bold text-[#44382F] mt-2">
            <AnimatedCounter value={summary?.music_interactions || 0} />
          </p>
        </div>
      </div>

      {summary?.insight_note && (
        <div className="editorial-card rounded-3xl p-5 flex items-start gap-3 text-xs sm:text-sm text-[#44382F]/85 border-[#F07848]/30">
          <ShieldAlert className="w-5 h-5 text-[#F07848] shrink-0 mt-0.5" />
          <p>{summary.insight_note}</p>
        </div>
      )}

      {/* Charts */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 editorial-card rounded-4xl p-6 sm:p-7">
          <h2 className="font-serif text-2xl font-semibold text-[#44382F] mb-1">
            Weekly Mood Patterns
          </h2>
          <p className="text-xs text-[#44382F]/60 mb-4">Daily average index over the past 7 days</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weekly}>
                <defs>
                  <linearGradient id="anaWeeklyWarm" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F07848" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#D8E65B" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" stroke="#8C7868" fontSize={12} tickLine={false} />
                <YAxis domain={[0, 100]} stroke="#8C7868" fontSize={12} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFF9F0",
                    border: "1px solid rgba(68,56,47,0.16)",
                    borderRadius: "14px",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="average_score"
                  name="Average Score"
                  stroke="#244D3B"
                  strokeWidth={2.5}
                  fill="url(#anaWeeklyWarm)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 editorial-card rounded-4xl p-6 sm:p-7">
          <h2 className="font-serif text-2xl font-semibold text-[#44382F] mb-1">
            Expression Distribution
          </h2>
          <p className="text-xs text-[#44382F]/60 mb-4">Proportional count of check-ins</p>
          {summary && summary.expression_distribution.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary.expression_distribution}
                    dataKey="count"
                    nameKey="expression"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {summary.expression_distribution.map((e) => (
                      <Cell
                        key={e.expression}
                        fill={MOOD_DOT_COLORS[e.expression] || "#8C7868"}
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
          ) : (
            <div className="h-64 flex items-center justify-center text-xs text-[#44382F]/60">
              No saved expression records yet.
            </div>
          )}
        </div>
      </div>

      <div className="editorial-card rounded-4xl p-6 sm:p-7">
        <h2 className="font-serif text-2xl font-semibold text-[#44382F] mb-1">
          30-Day Mood Rhythm
        </h2>
        <p className="text-xs text-[#44382F]/60 mb-4">Daily wellness cue across the past 30 days</p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthly}>
              <XAxis dataKey="label" stroke="#8C7868" fontSize={10} interval={3} tickLine={false} />
              <YAxis domain={[0, 100]} stroke="#8C7868" fontSize={12} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#FFF9F0",
                  border: "1px solid rgba(68,56,47,0.16)",
                  borderRadius: "14px",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="average_score" name="Daily Cue" fill="#F07848" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
