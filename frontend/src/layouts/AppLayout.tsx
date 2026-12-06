import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  CalendarDays,
  Camera,
  LayoutDashboard,
  LogOut,
  MessageCircleHeart,
  Music2,
  Settings,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { emotionService } from "../services/api";
import { BrandLogo } from "../components/ui/BrandLogo";
import { MoodBadge } from "../components/ui/MoodBadge";
import { pageTransition } from "../animations/variants";

const DOCK_ITEMS = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/studio", label: "Studio", icon: Camera },
  { to: "/companion", label: "Companion", icon: MessageCircleHeart },
  { to: "/music", label: "Music", icon: Music2 },
  { to: "/activities", label: "Activities", icon: Activity },
  { to: "/history", label: "History", icon: CalendarDays },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/profile", label: "Profile", icon: Settings },
];

export const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [latestMood, setLatestMood] = useState<{ expression: string; confidence: number } | null>(
    null
  );

  useEffect(() => {
    emotionService
      .latest()
      .then((res) => {
        if (res && res.expression) {
          setLatestMood({ expression: res.expression, confidence: res.confidence });
        }
      })
      .catch(() => {});
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen moodscape-canvas paper-grain text-[#44382F] flex flex-col">
      {/* Minimal Editorial Top Masthead */}
      <header className="sticky top-0 z-30 border-b border-[#44382F]/10 bg-[#F4EBDD]/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <NavLink to="/dashboard" className="shrink-0">
            <BrandLogo size="sm" />
          </NavLink>

          <div className="hidden md:flex items-center gap-2 text-xs text-[#44382F]/65">
            <span className="w-2 h-2 rounded-full bg-[#244D3B]" />
            <span>In-Memory Processing · Frames Never Saved</span>
          </div>

          <div className="flex items-center gap-3">
            {latestMood ? (
              <div className="hidden sm:flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-wider text-[#44382F]/55">
                  Latest Cue
                </span>
                <MoodBadge mood={latestMood.expression} confidence={latestMood.confidence} />
              </div>
            ) : (
              <NavLink
                to="/studio"
                className="hidden sm:inline-flex text-xs font-medium px-3.5 py-1.5 rounded-full bg-[#244D3B]/10 text-[#244D3B] hover:bg-[#244D3B]/20 transition"
              >
                + First Check-In
              </NavLink>
            )}

            <NavLink
              to="/profile"
              className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-[#FFF9F0] border border-[#44382F]/12 hover:border-[#F07848]/45 transition shadow-sm"
              title="Profile & Privacy Settings"
            >
              {user?.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.name}
                  className="w-7 h-7 rounded-full object-cover"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-[#F07848] text-[#FFF9F0] flex items-center justify-center text-xs font-bold">
                  {user?.name?.charAt(0).toUpperCase() || "M"}
                </div>
              )}
              <span className="text-xs font-medium text-[#44382F] max-w-[100px] truncate hidden sm:inline">
                {user?.name?.split(" ")[0]}
              </span>
            </NavLink>

            <button
              onClick={handleLogout}
              className="p-2 rounded-full bg-[#FFF9F0] border border-[#44382F]/12 text-[#44382F]/70 hover:text-[#FF725E] hover:border-[#FF725E]/40 transition"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Editorial Stage */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-32">
        <motion.div
          key={location.pathname}
          variants={pageTransition}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          <Outlet />
        </motion.div>
      </main>

      {/* Floating Editorial Navigation Dock */}
      <div className="fixed bottom-4 left-0 right-0 z-40 px-3 pointer-events-none flex justify-center">
        <nav
          aria-label="Primary Navigation"
          className="pointer-events-auto max-w-full overflow-x-auto no-scrollbar rounded-full bg-[#FFF9F0]/92 backdrop-blur-xl border border-[#44382F]/14 shadow-dock px-2 py-2 flex items-center gap-1"
        >
          {DOCK_ITEMS.map(({ to, label, icon: Icon }) => {
            const isActive = location.pathname === to;
            return (
              <NavLink
                key={to}
                to={to}
                className="relative px-3.5 sm:px-4 py-2 rounded-full flex items-center gap-2 text-xs font-medium transition-colors shrink-0"
              >
                {isActive && (
                  <motion.span
                    layoutId="dockActivePill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-[#244D3B] shadow-sm"
                  />
                )}
                <Icon
                  className={`relative z-10 w-4 h-4 transition-transform ${
                    isActive ? "text-[#D8E65B]" : "text-[#44382F]/70"
                  }`}
                />
                <span
                  className={`relative z-10 ${
                    isActive ? "text-[#FFF9F0] font-semibold" : "text-[#44382F]/80 hover:text-[#44382F]"
                  } hidden sm:inline`}
                >
                  {label}
                </span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
