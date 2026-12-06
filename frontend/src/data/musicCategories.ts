import { MusicCategoryMeta } from "../types";

export const MUSIC_LANGUAGES = ["All Languages", "Telugu", "Hindi", "Tamil"] as const;
export type MusicLanguageFilter = (typeof MUSIC_LANGUAGES)[number];

export const LANGUAGE_STYLES: Record<string, { bg: string; text: string }> = {
  Telugu: { bg: "bg-[#244D3B]", text: "text-[#FFF9F0]" },
  Hindi: { bg: "bg-[#F07848]", text: "text-[#FFF9F0]" },
  Tamil: { bg: "bg-[#8A3D6B]", text: "text-[#FFF9F0]" },
};

export const MUSIC_CATEGORIES: MusicCategoryMeta[] = [
  {
    name: "Happy",
    slug: "happy",
    subtitle: "Bright sunshine & joyful South & Hindi hits",
    group: "mood",
    image: "/assets/categories/happy.jpg",
    accent: "#F07848",
    playlistName: "Sunlit Rhythm & Joy",
    defaultCount: 12,
  },
  {
    name: "Sad",
    slug: "sad",
    subtitle: "Rainy-window soul & heartfelt melodies",
    group: "mood",
    image: "/assets/categories/sad.jpg",
    accent: "#6B93B8",
    playlistName: "Blue Sky Heartache",
    defaultCount: 12,
  },
  {
    name: "Angry",
    slug: "angry",
    subtitle: "Fierce anthems & high-intensity catharsis",
    group: "mood",
    image: "/assets/categories/angry.jpg",
    accent: "#FF725E",
    playlistName: "Crimson Power & Fire",
    defaultCount: 12,
  },
  {
    name: "Romantic",
    slug: "romantic",
    subtitle: "Dreamy pink skies & timeless love songs",
    group: "mood",
    image: "/assets/categories/romantic.jpg",
    accent: "#D98AB5",
    playlistName: "Rose Twilight Love",
    defaultCount: 12,
  },
  {
    name: "Relaxing",
    slug: "relaxing",
    subtitle: "Peaceful ocean tides & soothing vocals",
    group: "mood",
    image: "/assets/categories/relaxing.jpg",
    accent: "#F07848",
    playlistName: "Tangerine Shore Calm",
    defaultCount: 12,
  },
  {
    name: "Focus",
    slug: "focus",
    subtitle: "Steady poetic tracks for deep study flow",
    group: "mood",
    image: "/assets/categories/focus.jpg",
    accent: "#244D3B",
    playlistName: "Sunlit Desk Concentration",
    defaultCount: 12,
  },
  {
    name: "Motivational",
    slug: "motivational",
    subtitle: "Mountain-peak sunrise & unstoppable drive",
    group: "mood",
    image: "/assets/categories/motivational.jpg",
    accent: "#D8E65B",
    playlistName: "Summit Rise Anthems",
    defaultCount: 12,
  },
  {
    name: "Energetic",
    slug: "energetic",
    subtitle: "Vibrant beats & dance-floor momentum",
    group: "mood",
    image: "/assets/categories/energetic.jpg",
    accent: "#FF725E",
    playlistName: "Electric Color Pulse",
    defaultCount: 12,
  },
  {
    name: "Peaceful",
    slug: "peaceful",
    subtitle: "Lush green streams & gentle serenity",
    group: "mood",
    image: "/assets/categories/peaceful.jpg",
    accent: "#244D3B",
    playlistName: "Emerald Valley Stillness",
    defaultCount: 12,
  },
  {
    name: "Lo-Fi",
    slug: "lo-fi",
    subtitle: "Cozy rainy bedroom & late-night mellow flips",
    group: "mood",
    image: "/assets/categories/lo-fi.jpg",
    accent: "#44382F",
    playlistName: "Midnight Rain Lo-Fi",
    defaultCount: 12,
  },
];

export const CATEGORY_MAP: Record<string, MusicCategoryMeta> = Object.fromEntries(
  MUSIC_CATEGORIES.map((c) => [c.name, c])
);
