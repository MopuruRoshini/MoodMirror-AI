import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Download,
  LogOut,
  Save,
  Shield,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { emotionService, profileService } from "../services/api";

const MUSIC_GENRE_OPTIONS = ["Ambient", "Lo-Fi", "Acoustic", "Classical", "Electronic", "Pop"];
const ACTIVITY_CAT_OPTIONS = ["Mindfulness", "Movement", "Reflection", "Social", "Digital Detox"];

export const ProfilePage: React.FC = () => {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || "");
  const [genres, setGenres] = useState<string[]>(
    user?.preferences?.preferred_music_genres || ["Ambient", "Lo-Fi"]
  );
  const [actCats, setActCats] = useState<string[]>(
    user?.preferences?.preferred_activities || ["Mindfulness", "Movement"]
  );
  const [notif, setNotif] = useState({
    daily_checkin_reminder: user?.notification_settings?.daily_checkin_reminder ?? true,
    weekly_summary_email: user?.notification_settings?.weekly_summary_email ?? false,
    gentle_break_nudges: user?.notification_settings?.gentle_break_nudges ?? true,
  });
  const [privacy, setPrivacy] = useState({
    require_save_consent: user?.privacy_settings?.require_save_consent ?? true,
    never_store_images: user?.privacy_settings?.never_store_images ?? true,
    share_context_with_companion: user?.privacy_settings?.share_context_with_companion ?? true,
  });

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg("");
    try {
      await profileService.update({
        name,
        bio,
        avatar_url: avatarUrl,
        preferences: {
          preferred_music_genres: genres,
          preferred_activities: actCats,
        },
        notification_settings: notif,
        privacy_settings: privacy,
      });
      await refreshUser();
      setStatusMsg("Profile and privacy preferences saved.");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    const data = await profileService.exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `moodmirror-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteHistory = async () => {
    if (!window.confirm("Permanently delete all your saved mood history records?")) return;
    await emotionService.clearAll();
    setStatusMsg("All saved mood records have been deleted.");
  };

  const handleDeleteAccount = async () => {
    if (
      !window.confirm(
        "Permanently delete your MoodMirror AI account and ALL records? This cannot be undone."
      )
    )
      return;
    await profileService.deleteAccount();
    logout();
    navigate("/");
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <span className="text-xs uppercase tracking-[0.22em] text-[#F07848] font-semibold">
          Account &amp; Sovereignty
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#44382F] mt-1 flex items-center gap-3">
          <UserIcon className="w-8 h-8 text-[#244D3B]" />
          Profile &amp; Privacy Settings
        </h1>
        <p className="text-sm text-[#44382F]/70 mt-1">
          Tailor your Moodscape preferences and control every piece of your personal data.
        </p>
      </div>

      {statusMsg && (
        <div className="p-4 rounded-2xl bg-[#244D3B]/10 border border-[#244D3B]/25 text-xs text-[#244D3B] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="editorial-card rounded-4xl p-6 sm:p-7 space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#44382F]">Identity</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44382F]/80 mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F4EBDD]/60 border border-[#44382F]/12 text-sm text-[#44382F] focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#44382F]/80 mb-1.5">
                Avatar URL (Optional)
              </label>
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F4EBDD]/60 border border-[#44382F]/12 text-sm text-[#44382F] focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#44382F]/80 mb-1.5">
              Personal Intention / Bio
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="e.g., Cultivating calmer afternoon transitions."
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F4EBDD]/60 border border-[#44382F]/12 text-sm text-[#44382F] focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none"
            />
          </div>
        </div>

        <div className="editorial-card rounded-4xl p-6 sm:p-7 space-y-5">
          <h2 className="font-serif text-2xl font-semibold text-[#44382F]">Preferences</h2>
          <div>
            <p className="text-xs font-medium text-[#44382F]/75 mb-2">Preferred Music Genres</p>
            <div className="flex flex-wrap gap-2">
              {MUSIC_GENRE_OPTIONS.map((g) => (
                <button
                  type="button"
                  key={g}
                  onClick={() => toggleItem(genres, setGenres, g)}
                  className={`px-3.5 py-1.5 rounded-full text-xs border transition ${
                    genres.includes(g)
                      ? "bg-[#244D3B] border-[#244D3B] text-[#FFF9F0]"
                      : "bg-[#F4EBDD]/60 border-[#44382F]/12 text-[#44382F]/75"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#44382F]/75 mb-2">
              Preferred Activity Categories
            </p>
            <div className="flex flex-wrap gap-2">
              {ACTIVITY_CAT_OPTIONS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => toggleItem(actCats, setActCats, c)}
                  className={`px-3.5 py-1.5 rounded-full text-xs border transition ${
                    actCats.includes(c)
                      ? "bg-[#F07848] border-[#F07848] text-[#FFF9F0]"
                      : "bg-[#F4EBDD]/60 border-[#44382F]/12 text-[#44382F]/75"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-6">
          <div className="editorial-card rounded-4xl p-6 space-y-3">
            <h2 className="font-serif text-xl font-semibold text-[#44382F]">Notifications</h2>
            {[
              { key: "daily_checkin_reminder", label: "Daily check-in reminder" },
              { key: "gentle_break_nudges", label: "Gentle screen-break nudges" },
              { key: "weekly_summary_email", label: "Weekly reflection digest" },
            ].map(({ key, label }) => (
              <label
                key={key}
                className="flex items-center justify-between text-xs text-[#44382F]/80 py-1"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean((notif as any)[key])}
                  onChange={(e) => setNotif({ ...notif, [key]: e.target.checked })}
                  className="rounded border-[#44382F]/30 text-[#244D3B]"
                />
              </label>
            ))}
          </div>

          <div className="editorial-card rounded-4xl p-6 space-y-3">
            <h2 className="font-serif text-xl font-semibold text-[#44382F] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#244D3B]" />
              Privacy Controls
            </h2>
            {[
              { key: "require_save_consent", label: "Require explicit consent before saving moods" },
              { key: "never_store_images", label: "Never store webcam images or video" },
              {
                key: "share_context_with_companion",
                label: "Share recent mood context with AI Companion",
              },
            ].map(({ key, label }) => (
              <label
                key={key}
                className="flex items-center justify-between text-xs text-[#44382F]/80 py-1 gap-3"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean((privacy as any)[key])}
                  onChange={(e) => setPrivacy({ ...privacy, [key]: e.target.checked })}
                  className="rounded border-[#44382F]/30 text-[#F07848]"
                />
              </label>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#244D3B] hover:bg-[#F07848] text-sm font-medium text-[#FFF9F0] shadow-sm transition"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving Changes..." : "Save Profile & Settings"}
        </button>
      </form>

      <div className="editorial-card rounded-4xl p-6 sm:p-7 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#44382F]">Data Control &amp; Account</h2>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#F4EBDD] hover:bg-[#D8E65B]/50 border border-[#44382F]/12 text-xs font-medium text-[#44382F] transition"
          >
            <Download className="w-4 h-4 text-[#244D3B]" />
            Export All My Data (JSON)
          </button>

          <button
            onClick={handleDeleteHistory}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#F07848]/15 hover:bg-[#F07848]/25 border border-[#F07848]/35 text-xs font-medium text-[#B5461B] transition"
          >
            <Trash2 className="w-4 h-4" />
            Delete Mood History
          </button>

          <button
            onClick={handleDeleteAccount}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#FF725E]/15 hover:bg-[#FF725E]/25 border border-[#FF725E]/35 text-xs font-medium text-[#9E2818] transition"
          >
            <Trash2 className="w-4 h-4" />
            Delete Account
          </button>

          <button
            onClick={() => {
              logout();
              navigate("/");
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#FFF9F0] border border-[#44382F]/15 text-xs font-medium text-[#44382F]/80 hover:text-[#44382F] transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
};
