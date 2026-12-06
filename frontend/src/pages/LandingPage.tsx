import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  EyeOff,
  Lock,
  MessageCircleHeart,
  Music2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BrandLogo } from "../components/ui/BrandLogo";
import { EmotionOrbCanvas } from "../components/three/EmotionOrbCanvas";
import { useAuth } from "../contexts/AuthContext";
import { cardItem, staggerContainer } from "../animations/variants";

const SCULPTURE_MOODS = [
  "Happy",
  "Sad",
  "Angry",
  "Neutral",
  "Surprised",
  "Fearful",
  "Disgusted",
];

const FEATURES = [
  {
    icon: Camera,
    title: "Live Emotion Studio",
    tag: "YuNet + Ensemble",
    desc: "Opt-in webcam capture with multi-frame temporal smoothing and quality checks. Estimates 7 expressions without storing footage.",
    tint: "bg-[#F07848]/12 text-[#B5461B]",
  },
  {
    icon: MessageCircleHeart,
    title: "Warm AI Companion",
    tag: "Reflective Dialogue",
    desc: "A gentle, non-judgmental conversation space attuned to your recent check-in cues—built for reflection, never clinical diagnosis.",
    tint: "bg-[#D98AB5]/18 text-[#7A355B]",
  },
  {
    icon: Music2,
    title: "Mood Soundscapes",
    tag: "Curated & Live Previews",
    desc: "Editorial song collections with licensed 30-second audio previews when supported and direct external streaming links.",
    tint: "bg-[#D8E65B]/35 text-[#495712]",
  },
  {
    icon: Activity,
    title: "Botanical Micro-Resets",
    tag: "3–20 Min Rituals",
    desc: "Breathwork, short walks, gratitude notes, and screen breaks tailored to how your day feels—with satisfying completion tracking.",
    tint: "bg-[#244D3B]/12 text-[#244D3B]",
  },
  {
    icon: BarChart3,
    title: "Living Mood Calendar",
    tag: "Trends & Insights",
    desc: "Color-coded daily timelines, weekly and monthly rhythms, and transparent probability distributions over time.",
    tint: "bg-[#FF725E]/15 text-[#B8301E]",
  },
  {
    icon: ShieldCheck,
    title: "Consent & Sovereignty",
    tag: "Zero Image Storage",
    desc: "Camera frames stay transient in memory. Export your complete history as JSON or erase everything in one click.",
    tint: "bg-[#244D3B]/12 text-[#244D3B]",
  },
];

const DEMO_STORIES = [
  {
    name: "Roshini K. (Demo Persona)",
    role: "Creative Technologist",
    mood: "Happy",
    quote:
      "Seeing my day as a tactile 3D sculpture instead of a cold metric chart makes checking in feel like a mindful pause rather than a chore.",
  },
  {
    name: "Aarav M. (Demo Persona)",
    role: "Product Designer",
    mood: "Neutral",
    quote:
      "The temporal capture catches when I'm drained after long critiques and pairs me with calm acoustic tracks in seconds.",
  },
  {
    name: "Elena R. (Demo Persona)",
    role: "Graduate Researcher",
    mood: "Sad",
    quote:
      "I love that MoodMirror lets me correct an estimate anytime and reminds me facial expressions are only gentle surface cues.",
  },
];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const [orbMood, setOrbMood] = useState("Happy");

  return (
    <div className="min-h-screen moodscape-canvas paper-grain text-[#44382F]">
      {/* Editorial Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#44382F]/10 bg-[#F4EBDD]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
          <Link to="/">
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#44382F]/75">
            <a href="#how-it-works" className="hover:text-[#F07848] transition">
              How It Works
            </a>
            <a href="#features" className="hover:text-[#F07848] transition">
              Moodscape
            </a>
            <a href="#privacy" className="hover:text-[#F07848] transition">
              Privacy
            </a>
            <a href="#stories" className="hover:text-[#F07848] transition">
              Stories
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="px-5 py-2.5 rounded-full bg-[#244D3B] text-[#FFF9F0] text-sm font-medium hover:bg-[#1b3a2c] transition shadow-sm"
              >
                Enter Moodscape
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-full text-sm font-medium text-[#44382F] hover:bg-[#44382F]/8 transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-5 py-2.5 rounded-full bg-[#244D3B] text-[#FFF9F0] text-sm font-medium hover:bg-[#F07848] transition shadow-sm"
                >
                  Begin Journey
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Asymmetric Editorial Hero */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-20 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-7 space-y-7"
        >
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[#FFF9F0] border border-[#44382F]/12 text-xs font-medium text-[#244D3B] shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-[#F07848]" />
            The Living Moodscape · Privacy-First AI Wellness
          </div>

          <h1 className="font-serif text-5xl sm:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.03] text-[#44382F]">
            Understand Your Mood.{" "}
            <span className="italic text-[#F07848]">Discover Your Balance.</span>
          </h1>

          <p className="text-base sm:text-lg text-[#44382F]/80 max-w-xl leading-relaxed">
            An artistic, emotion-aware companion that translates brief facial expression check-ins
            into living 3D sculptures, gentle reflections, matched soundscapes, and restorative
            daily rituals—without ever storing your camera footage.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <Link
              to={user ? "/studio" : "/register"}
              className="inline-flex items-center gap-2.5 px-7 py-4 rounded-full bg-[#244D3B] text-[#FFF9F0] text-sm sm:text-base font-medium hover:bg-[#F07848] transition-all shadow-editorial hover:scale-[1.02]"
            >
              Start Your Mood Journey
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 px-6 py-4 rounded-full bg-[#FFF9F0] border border-[#44382F]/15 text-sm font-medium text-[#44382F] hover:border-[#F07848] transition"
            >
              Explore the Ritual
            </a>
          </div>

          <p className="text-xs text-[#44382F]/60 max-w-lg">
            * Facial expression analysis estimates outward visual cues only and is never a
            psychological diagnosis or substitute for care.
          </p>
        </motion.div>

        {/* Interactive 3D Sculpture Gallery Stage */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="lg:col-span-5"
        >
          <div className="editorial-card rounded-5xl p-6 sm:p-7 relative overflow-hidden">
            {/* Organic decorative botanical blob */}
            <svg
              viewBox="0 0 200 200"
              className="absolute -top-12 -right-12 w-44 h-44 text-[#D8E65B]/35 pointer-events-none"
              fill="currentColor"
            >
              <path d="M44.7,-64.2C57.6,-56.3,67.3,-42.9,73.1,-27.9C78.9,-12.9,80.9,3.8,76.3,18.7C71.7,33.6,60.5,46.7,47.2,57.1C33.9,67.5,18.4,75.1,1.7,72.8C-15,70.5,-32.9,58.2,-46.9,44.4C-60.9,30.6,-71,15.3,-72.9,-1.1C-74.8,-17.5,-68.4,-35,-56.6,-44.1C-44.8,-53.2,-27.6,-53.8,-12.4,-60.1C2.8,-66.3,16,-78.2,29.5,-76.8C43,-75.4,56.8,-60.7,44.7,-64.2Z" transform="translate(100 100)" />
            </svg>

            <div className="flex items-center justify-between relative z-10">
              <span className="text-[11px] uppercase tracking-[0.22em] text-[#244D3B] font-semibold">
                Interactive 3D Sculpture
              </span>
              <span className="text-xs px-3 py-1 rounded-full bg-[#F4EBDD] border border-[#44382F]/12 text-[#44382F] font-medium">
                {orbMood}
              </span>
            </div>

            <EmotionOrbCanvas mood={orbMood} className="w-full h-72 sm:h-80" showCaption />

            <div className="mt-4 pt-4 border-t border-[#44382F]/10">
              <p className="text-xs text-[#44382F]/65 mb-2.5">
                Select an expression to morph the sculpture (move cursor to tilt):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SCULPTURE_MOODS.map((m) => (
                  <button
                    key={m}
                    onClick={() => setOrbMood(m)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition border ${
                      orbMood === m
                        ? "bg-[#244D3B] text-[#FFF9F0] border-[#244D3B]"
                        : "bg-[#F4EBDD]/70 border-[#44382F]/12 text-[#44382F]/75 hover:border-[#F07848]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* How It Works — Staggered Editorial Chapters */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 border-t border-[#44382F]/10">
        <div className="grid lg:grid-cols-12 gap-8 items-end mb-12">
          <div className="lg:col-span-7">
            <span className="text-xs uppercase tracking-[0.22em] text-[#F07848] font-semibold">
              Chapter One · The Flow
            </span>
            <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-[#44382F] mt-2">
              Three Quiet Moments of Clarity
            </h2>
          </div>
          <p className="lg:col-span-5 text-sm text-[#44382F]/75 leading-relaxed">
            Designed to feel like opening a sketchbook—calm, transparent, and always guided by your
            consent.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-7">
          {[
            {
              step: "01",
              bg: "bg-[#FFF9F0]",
              accent: "text-[#F07848]",
              title: "Opt-In Burst Capture",
              body: "Grant camera access only when you tap Start Camera, or check in manually. Five quick frames are sampled in memory and discarded immediately.",
            },
            {
              step: "02",
              bg: "bg-[#FFF9F0] md:translate-y-6",
              accent: "text-[#244D3B]",
              title: "Quality-Gated Estimation",
              body: "YuNet aligns your face, lighting and sharpness checks filter blurry frames, and a calibrated ensemble estimates outward expression probabilities.",
            },
            {
              step: "03",
              bg: "bg-[#FFF9F0]",
              accent: "text-[#D98AB5]",
              title: "Living Sound & Rituals",
              body: "Your 3D mood sculpture morphs in response while your companion offers supportive dialogue, curated tracks, and short restorative resets.",
            },
          ].map((item) => (
            <motion.div
              key={item.step}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              className={`editorial-card editorial-card-hover rounded-4xl p-7 ${item.bg}`}
            >
              <div className={`font-display text-4xl font-bold ${item.accent} mb-4`}>
                {item.step}
              </div>
              <h3 className="font-serif text-2xl font-semibold text-[#44382F] mb-2.5">
                {item.title}
              </h3>
              <p className="text-sm text-[#44382F]/75 leading-relaxed">{item.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Feature Showcase — Asymmetric Editorial Collage */}
      <section id="features" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 border-t border-[#44382F]/10">
        <div className="max-w-2xl mb-12">
          <span className="text-xs uppercase tracking-[0.22em] text-[#244D3B] font-semibold">
            Chapter Two · Capabilities
          </span>
          <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-[#44382F] mt-2">
            Crafted Like a <span className="italic text-[#F07848]">Living Journal</span>
          </h2>
        </div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {FEATURES.map(({ icon: Icon, title, tag, desc, tint }) => (
            <motion.div
              key={title}
              variants={cardItem}
              className="editorial-card editorial-card-hover rounded-4xl p-7 flex flex-col justify-between space-y-5"
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${tint}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-[#F4EBDD] text-[#44382F]/70">
                    {tag}
                  </span>
                </div>
                <h3 className="font-display text-xl font-bold text-[#44382F] mb-2">{title}</h3>
                <p className="text-sm text-[#44382F]/75 leading-relaxed">{desc}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* Privacy & Ethics Spread */}
      <section id="privacy" className="max-w-7xl mx-auto px-5 sm:px-8 py-16">
        <div className="rounded-5xl bg-[#244D3B] text-[#FFF9F0] p-8 sm:p-12 grid lg:grid-cols-12 gap-8 items-center shadow-editorial">
          <div className="lg:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#D8E65B] font-semibold">
              <Lock className="w-4 h-4" />
              Privacy &amp; Ethical AI Commitment
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold leading-tight">
              Your Face Never Becomes Stored Footage
            </h2>
            <p className="text-sm sm:text-base text-[#FFF9F0]/80 leading-relaxed">
              MoodMirror AI processes frames transiently in memory and discards them right after
              computing expression probabilities. You decide when check-ins save, and you can
              export or delete your entire record anytime.
            </p>
          </div>

          <div className="lg:col-span-6 grid sm:grid-cols-2 gap-4">
            {[
              { icon: EyeOff, label: "Zero video or image storage by default" },
              { icon: CheckCircle2, label: "Explicit consent before saving records" },
              { icon: ShieldCheck, label: "Bcrypt passwords & scoped JWT auth" },
              { icon: Activity, label: "One-click JSON export & account wipe" },
            ].map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="rounded-3xl bg-[#FFF9F0]/10 border border-[#FFF9F0]/15 p-4 flex items-start gap-3"
              >
                <Icon className="w-5 h-5 text-[#D8E65B] shrink-0 mt-0.5" />
                <span className="text-sm text-[#FFF9F0]/95">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Demo Testimonials */}
      <section id="stories" className="max-w-7xl mx-auto px-5 sm:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs uppercase tracking-[0.22em] text-[#F07848] font-semibold">
            Illustrative Demo Stories
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#44382F] mt-2">
            Gentle Check-Ins for Real Days
          </h2>
          <p className="text-xs text-[#44382F]/60 mt-2">
            Note: These cards represent clearly labeled demo personas illustrating typical workflows.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {DEMO_STORIES.map((story) => (
            <div
              key={story.name}
              className="editorial-card rounded-4xl p-7 flex flex-col justify-between space-y-6"
            >
              <p className="font-serif italic text-base text-[#44382F]/90 leading-relaxed">
                “{story.quote}”
              </p>
              <div className="pt-4 border-t border-[#44382F]/10 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#44382F]">{story.name}</p>
                  <p className="text-xs text-[#44382F]/60">{story.role}</p>
                </div>
                <span className="text-xs px-3 py-1 rounded-full bg-[#F4EBDD] text-[#244D3B] font-medium">
                  {story.mood}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#44382F]/12 bg-[#EFE3D0]/70 py-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <BrandLogo size="sm" />
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#44382F]/70">
            <Link to="/login" className="hover:text-[#F07848] transition">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-[#F07848] transition">
              Create Account
            </Link>
            <a href="#privacy" className="hover:text-[#F07848] transition">
              Privacy Commitment
            </a>
          </div>
          <p className="text-xs text-[#44382F]/60">
            © {new Date().getFullYear()} MoodMirror AI · Wellness companion, not medical advice.
          </p>
        </div>
      </footer>
    </div>
  );
};
