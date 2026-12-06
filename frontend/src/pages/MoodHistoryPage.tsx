import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Search,
  Trash2,
} from "lucide-react";
import { analyticsService, emotionService } from "../services/api";
import { MoodRecord, TrendPoint } from "../types";
import { MoodBadge, MOOD_DOT_COLORS } from "../components/ui/MoodBadge";

const EXPRESSIONS = ["All", "Happy", "Sad", "Angry", "Fearful", "Surprised", "Disgusted", "Neutral"];

export const MoodHistoryPage: React.FC = () => {
  const [records, setRecords] = useState<MoodRecord[]>([]);
  const [weekly, setWeekly] = useState<TrendPoint[]>([]);
  const [monthly, setMonthly] = useState<TrendPoint[]>([]);
  const [trendRange, setTrendRange] = useState<"weekly" | "monthly">("weekly");
  const [filterExpr, setFilterExpr] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRecord, setSelectedRecord] = useState<MoodRecord | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [histRes, weekRes, monthRes] = await Promise.all([
        emotionService.history({
          expression: filterExpr === "All" ? undefined : filterExpr,
          search: searchTerm.trim() || undefined,
          limit: 200,
        }),
        analyticsService.weekly(),
        analyticsService.monthly(),
      ]);
      setRecords(histRes || []);
      setWeekly(weekRes || []);
      setMonthly(monthRes || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterExpr]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  const handleDeleteOne = async (id: number) => {
    await emotionService.deleteOne(id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
    if (selectedRecord?.id === id) setSelectedRecord(null);
  };

  const handleClearAll = async () => {
    if (!window.confirm("Delete your entire saved mood history? This cannot be undone.")) return;
    await emotionService.clearAll();
    setRecords([]);
    setSelectedRecord(null);
  };

  const recordsByDate = useMemo(() => {
    const map: Record<string, MoodRecord[]> = {};
    records.forEach((r) => {
      const key = new Date(r.recorded_at).toISOString().slice(0, 10);
      if (!map[key]) map[key] = [];
      map[key].push(r);
    });
    return map;
  }, [records]);

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateKey?: string }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, dateKey: iso });
    }
    return cells;
  }, [calendarMonth]);

  const displayedRecords = useMemo(() => {
    if (!selectedDateKey) return records;
    return records.filter(
      (r) => new Date(r.recorded_at).toISOString().slice(0, 10) === selectedDateKey
    );
  }, [records, selectedDateKey]);

  const latest = records[0];
  const previous = records[1];

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-[0.22em] text-[#F07848] font-semibold">
            Living Archive
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#44382F] mt-1 flex items-center gap-3">
            <CalendarDays className="w-8 h-8 text-[#244D3B]" />
            Mood History &amp; Calendar
          </h1>
          <p className="text-sm text-[#44382F]/70 mt-1">
            Color-coded daily check-ins, side-by-side comparisons, and weekly/monthly trends.
          </p>
        </div>

        {records.length > 0 && (
          <button
            onClick={handleClearAll}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FF725E]/15 border border-[#FF725E]/35 text-xs font-medium text-[#9E2818] hover:bg-[#FF725E]/25 transition self-start"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All History
          </button>
        )}
      </div>

      {/* Trend Chart + Latest vs Previous */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 editorial-card rounded-4xl p-6 sm:p-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#44382F]">
                {trendRange === "weekly" ? "Weekly" : "Monthly"} Mood Trajectory
              </h2>
              <p className="text-xs text-[#44382F]/60">
                Daily average expression-derived wellness index
              </p>
            </div>
            <div className="inline-flex p-1 rounded-full bg-[#F4EBDD] border border-[#44382F]/12">
              <button
                onClick={() => setTrendRange("weekly")}
                className={`px-3.5 py-1 rounded-full text-xs font-medium transition ${
                  trendRange === "weekly" ? "bg-[#244D3B] text-[#FFF9F0]" : "text-[#44382F]/70"
                }`}
              >
                7 Days
              </button>
              <button
                onClick={() => setTrendRange("monthly")}
                className={`px-3.5 py-1 rounded-full text-xs font-medium transition ${
                  trendRange === "monthly" ? "bg-[#244D3B] text-[#FFF9F0]" : "text-[#44382F]/70"
                }`}
              >
                30 Days
              </button>
            </div>
          </div>

          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              {trendRange === "weekly" ? (
                <AreaChart data={weekly}>
                  <defs>
                    <linearGradient id="histAreaWarm" x1="0" y1="0" x2="0" y2="1">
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
                    name="Score"
                    stroke="#244D3B"
                    strokeWidth={2.5}
                    fill="url(#histAreaWarm)"
                  />
                </AreaChart>
              ) : (
                <BarChart data={monthly}>
                  <XAxis dataKey="label" stroke="#8C7868" fontSize={10} interval={4} tickLine={false} />
                  <YAxis domain={[0, 100]} stroke="#8C7868" fontSize={12} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFF9F0",
                      border: "1px solid rgba(68,56,47,0.16)",
                      borderRadius: "14px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="average_score" name="Score" fill="#F07848" radius={[6, 6, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 editorial-card rounded-4xl p-6 sm:p-7 flex flex-col justify-between space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#44382F]">Mood Comparison</h2>
          {latest ? (
            <div className="space-y-4">
              <div className="p-4 rounded-3xl bg-[#F4EBDD]/70 border border-[#44382F]/10">
                <p className="text-[11px] text-[#44382F]/60 uppercase tracking-wider">
                  Latest Entry
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <MoodBadge mood={latest.expression} confidence={latest.confidence} />
                  <span className="font-mono text-sm font-semibold text-[#244D3B]">
                    {latest.mood_score}/100
                  </span>
                </div>
              </div>
              {previous ? (
                <div className="p-4 rounded-3xl bg-[#F4EBDD]/40 border border-[#44382F]/10">
                  <p className="text-[11px] text-[#44382F]/60 uppercase tracking-wider">
                    Previous Entry
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <MoodBadge mood={previous.expression} confidence={previous.confidence} />
                    <span className="font-mono text-sm text-[#44382F]/75">
                      {previous.mood_score}/100
                    </span>
                  </div>
                  <p className="text-xs text-[#44382F]/70 mt-2.5">
                    Shift:{" "}
                    <span className="font-semibold text-[#244D3B]">
                      {latest.mood_score >= previous.mood_score ? "+" : ""}
                      {latest.mood_score - previous.mood_score} pts
                    </span>
                  </p>
                </div>
              ) : (
                <p className="text-xs text-[#44382F]/65">
                  Save one more check-in to compare recent entries side-by-side.
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#44382F]/65">No saved mood entries yet.</p>
          )}
        </div>
      </div>

      {/* Artistic Mood Calendar + Searchable Timeline */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 editorial-card rounded-4xl p-6 sm:p-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-[#44382F]">
              {calendarMonth.toLocaleString("default", { month: "long", year: "numeric" })}
            </h2>
            <div className="flex items-center gap-1">
              <button
                onClick={() =>
                  setCalendarMonth(
                    new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                  )
                }
                className="p-1.5 rounded-full hover:bg-[#F4EBDD] text-[#44382F]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() =>
                  setCalendarMonth(
                    new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                  )
                }
                className="p-1.5 rounded-full hover:bg-[#F4EBDD] text-[#44382F]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] text-[#44382F]/55">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell, idx) => {
              if (!cell.day || !cell.dateKey) {
                return <div key={`empty-${idx}`} className="h-11" />;
              }
              const dayRecords = recordsByDate[cell.dateKey] || [];
              const domMood = dayRecords[0]?.expression;
              const dotColor = domMood ? MOOD_DOT_COLORS[domMood] || "#8C7868" : undefined;
              const isSelected = selectedDateKey === cell.dateKey;
              return (
                <button
                  key={cell.dateKey}
                  onClick={() => setSelectedDateKey(isSelected ? null : cell.dateKey!)}
                  style={
                    dotColor && !isSelected
                      ? { backgroundColor: `${dotColor}22`, borderColor: `${dotColor}60` }
                      : undefined
                  }
                  className={`h-11 rounded-2xl border text-xs flex flex-col items-center justify-center transition ${
                    isSelected
                      ? "border-[#244D3B] bg-[#244D3B] text-[#FFF9F0] font-semibold"
                      : dayRecords.length > 0
                      ? "text-[#44382F] font-medium"
                      : "border-[#44382F]/8 bg-[#F4EBDD]/40 text-[#44382F]/50 hover:border-[#F07848]/40"
                  }`}
                >
                  <span>{cell.day}</span>
                  {domMood && (
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-0.5"
                      style={{ backgroundColor: isSelected ? "#D8E65B" : dotColor }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {selectedDateKey && (
            <button
              onClick={() => setSelectedDateKey(null)}
              className="text-xs font-medium text-[#F07848] hover:underline"
            >
              Showing {selectedDateKey} · Show all dates
            </button>
          )}
        </div>

        <div className="lg:col-span-7 editorial-card rounded-4xl p-6 sm:p-7 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <form onSubmit={handleSearchSubmit} className="flex-1 relative">
              <Search className="w-4 h-4 text-[#44382F]/45 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search notes or expressions..."
                className="w-full pl-9 pr-3 py-2.5 rounded-full bg-[#F4EBDD]/60 border border-[#44382F]/12 focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none text-xs text-[#44382F]"
              />
            </form>
            <select
              value={filterExpr}
              onChange={(e) => setFilterExpr(e.target.value)}
              className="px-4 py-2.5 rounded-full bg-[#F4EBDD]/70 border border-[#44382F]/12 text-xs text-[#44382F] focus:outline-none"
            >
              {EXPRESSIONS.map((e) => (
                <option key={e} value={e}>
                  {e === "All" ? "All Expressions" : e}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5 max-h-[390px] overflow-y-auto pr-1">
            {loading ? (
              <p className="text-xs text-[#44382F]/60">Loading mood timeline...</p>
            ) : displayedRecords.length === 0 ? (
              <p className="text-xs text-[#44382F]/60 py-10 text-center">
                No matching mood entries found.
              </p>
            ) : (
              displayedRecords.map((rec) => (
                <div
                  key={rec.id}
                  onClick={() => setSelectedRecord(selectedRecord?.id === rec.id ? null : rec)}
                  className="p-4 rounded-3xl bg-[#F4EBDD]/55 hover:bg-[#F4EBDD]/85 border border-[#44382F]/10 cursor-pointer transition space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <MoodBadge mood={rec.expression} confidence={rec.confidence} />
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#FFF9F0] border border-[#44382F]/10 text-[#44382F]/70">
                        {rec.source}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono font-semibold text-[#244D3B]">
                        {rec.mood_score}/100
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteOne(rec.id);
                        }}
                        className="p-1.5 rounded-full text-[#44382F]/50 hover:text-[#FF725E] hover:bg-[#FF725E]/15"
                        title="Delete record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#44382F]/65">
                    {new Date(rec.recorded_at).toLocaleString()}
                    {rec.optional_user_feedback ? ` · “${rec.optional_user_feedback}”` : ""}
                  </p>

                  <AnimatePresence>
                    {selectedRecord?.id === rec.id && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="pt-2 border-t border-[#44382F]/10 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]"
                      >
                        {Object.entries(rec.expression_distribution || {}).map(([k, v]) => (
                          <div
                            key={k}
                            className="bg-[#FFF9F0] rounded-xl px-2.5 py-1.5 flex justify-between border border-[#44382F]/10"
                          >
                            <span className="text-[#44382F]">{k}</span>
                            <span className="font-mono text-[#244D3B]">{Number(v).toFixed(1)}%</span>
                          </div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
