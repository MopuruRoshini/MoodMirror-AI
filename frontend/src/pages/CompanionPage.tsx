import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Eraser, Send, Sparkles } from "lucide-react";
import { companionService, emotionService } from "../services/api";
import { ChatMessage } from "../types";
import { EmotionOrbCanvas } from "../components/three/EmotionOrbCanvas";

const STARTERS = [
  "I feel exhausted today.",
  "Help me reset between intense work blocks.",
  "I'm feeling overwhelmed and need a grounding step.",
  "What calm music or activity fits my recent mood?",
];

const MOOD_PILLS = ["Auto", "Happy", "Sad", "Angry", "Fearful", "Surprised", "Neutral"];

export const CompanionPage: React.FC = () => {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [selectedMood, setSelectedMood] = useState("Auto");
  const [latestDetected, setLatestDetected] = useState<string>("Neutral");
  const [suggestedActions, setSuggestedActions] = useState<string[]>([]);
  const [aiMode, setAiMode] = useState<string>("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [hist, latest] = await Promise.all([
          companionService.history(),
          emotionService.latest(),
        ]);
        setMessages(hist || []);
        if (latest?.expression) {
          setLatestDetected(latest.expression);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    setInput("");
    setSending(true);
    try {
      const res = await companionService.chat({
        message: content,
        selected_mood: selectedMood === "Auto" ? undefined : selectedMood,
      });
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
      setSuggestedActions(res.suggested_actions || []);
      setAiMode(res.ai_mode || "");
    } catch {
      // handled gracefully
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    await companionService.clearHistory();
    setMessages([]);
    setSuggestedActions([]);
  };

  const handleActionClick = (action: string) => {
    const lower = action.toLowerCase();
    if (lower.includes("music") || lower.includes("playlist") || lower.includes("track")) {
      navigate("/music");
    } else {
      navigate("/activities");
    }
  };

  const orbMood = selectedMood === "Auto" ? latestDetected : selectedMood;

  return (
    <div className="grid lg:grid-cols-12 gap-6 min-h-[600px] lg:h-[calc(100vh-11.5rem)]">
      {/* Left: Animated 3D Companion & Context */}
      <div className="lg:col-span-4 editorial-card rounded-5xl p-6 flex flex-col justify-between space-y-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#F07848] font-semibold">
              AI Companion
            </span>
            {aiMode && (
              <span className="text-[11px] px-3 py-0.5 rounded-full bg-[#F4EBDD] border border-[#44382F]/12 text-[#244D3B] font-medium">
                {aiMode === "fallback" ? "Built-in Wellness Engine" : `Live ${aiMode}`}
              </span>
            )}
          </div>

          <div className="rounded-4xl bg-[#F4EBDD]/70 border border-[#44382F]/10 p-2">
            <EmotionOrbCanvas mood={orbMood} className="w-full h-44" showCaption />
          </div>

          <div>
            <h1 className="font-serif text-2xl font-semibold text-[#44382F]">Mirror Companion</h1>
            <p className="text-xs text-[#44382F]/70 mt-1 leading-relaxed">
              Warm, non-judgmental conversation aware of your latest cue ({latestDetected}). Built
              for reflection, never medical diagnosis.
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#44382F]/80 mb-2">Mood Context</p>
            <div className="flex flex-wrap gap-1.5">
              {MOOD_PILLS.map((m) => (
                <button
                  key={m}
                  onClick={() => setSelectedMood(m)}
                  className={`px-3 py-1 rounded-full text-xs border transition ${
                    selectedMood === m
                      ? "bg-[#244D3B] border-[#244D3B] text-[#FFF9F0]"
                      : "bg-[#F4EBDD]/60 border-[#44382F]/12 text-[#44382F]/75 hover:border-[#F07848]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-[#44382F]/10">
          <p className="text-xs font-semibold text-[#44382F]/80">Conversation Starters</p>
          <div className="space-y-1.5">
            {STARTERS.map((starter) => (
              <button
                key={starter}
                onClick={() => sendMessage(starter)}
                className="w-full text-left text-xs px-3.5 py-2.5 rounded-2xl bg-[#F4EBDD]/65 hover:bg-[#D8E65B]/35 border border-[#44382F]/10 text-[#44382F]/85 transition"
              >
                “{starter}”
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Warm Dialogue Canvas */}
      <div className="lg:col-span-8 editorial-card rounded-5xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#44382F]/10 flex items-center justify-between bg-[#FFF9F0]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#F07848] flex items-center justify-center text-[#FFF9F0] shadow-sm">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#44382F]">Living Moodscape Dialogue</p>
              <p className="text-[11px] text-[#244D3B]">Empathetic &amp; Context-Aware</p>
            </div>
          </div>
          <button
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs text-[#44382F]/70 hover:text-[#FF725E] hover:bg-[#FF725E]/10 border border-[#44382F]/12 transition"
          >
            <Eraser className="w-3.5 h-3.5" />
            Clear Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-4 bg-[#F4EBDD]/35">
          {loading ? (
            <p className="text-xs text-[#44382F]/60">Loading conversation history...</p>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3 py-12">
              <div className="w-12 h-12 rounded-full bg-[#D8E65B]/45 flex items-center justify-center text-[#244D3B]">
                <Sparkles className="w-6 h-6" />
              </div>
              <p className="font-serif text-2xl font-semibold text-[#44382F]">
                How is your day unfolding?
              </p>
              <p className="text-xs text-[#44382F]/65 leading-relaxed">
                Share a thought or click one of the prompts on the left. Your companion responds to
                both your words and your recent mood context.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[82%] rounded-3xl px-5 py-3.5 text-sm leading-relaxed shadow-sm ${
                    msg.role === "user"
                      ? "bg-[#244D3B] text-[#FFF9F0] rounded-br-md"
                      : "bg-[#FFF9F0] text-[#44382F] border border-[#44382F]/12 rounded-bl-md"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.message}</p>
                  <p
                    className={`text-[10px] mt-1.5 ${
                      msg.role === "user" ? "text-[#FFF9F0]/65" : "text-[#44382F]/50"
                    }`}
                  >
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {msg.ai_mode && msg.role === "assistant" ? ` · ${msg.ai_mode}` : ""}
                  </p>
                </div>
              </motion.div>
            ))
          )}

          {/* Smooth Typing Indicator */}
          {sending && (
            <div className="flex justify-start">
              <div className="px-5 py-3.5 rounded-3xl rounded-bl-md bg-[#FFF9F0] border border-[#44382F]/12 flex items-center gap-1.5">
                {[0, 1, 2].map((dot) => (
                  <motion.span
                    key={dot}
                    animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: dot * 0.16 }}
                    className="w-2 h-2 rounded-full bg-[#F07848]"
                  />
                ))}
              </div>
            </div>
          )}

          {suggestedActions.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {suggestedActions.map((act) => (
                <button
                  key={act}
                  onClick={() => handleActionClick(act)}
                  className="text-xs px-3.5 py-1.5 rounded-full bg-[#FFF9F0] border border-[#F07848]/35 text-[#B5461B] hover:bg-[#F07848] hover:text-[#FFF9F0] transition shadow-sm"
                >
                  ✨ {act}
                </button>
              ))}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 border-t border-[#44382F]/10 bg-[#FFF9F0] flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Write what's on your mind..."
            className="flex-1 px-4 py-3 rounded-full bg-[#F4EBDD]/70 border border-[#44382F]/12 focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none text-sm text-[#44382F]"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="px-5 py-3 rounded-full bg-[#244D3B] hover:bg-[#F07848] text-sm font-medium text-[#FFF9F0] disabled:opacity-40 transition flex items-center gap-2 shadow-sm"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
