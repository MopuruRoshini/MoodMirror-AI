import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("moodmirror_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("moodmirror_token");
    }
    return Promise.reject(error);
  }
);

export const authService = {
  register: (data: { name: string; email: string; password: string }) =>
    api.post("/auth/register", data).then((r) => r.data),
  login: (data: { email: string; password: string }) =>
    api.post("/auth/login", data).then((r) => r.data),
  forgotPassword: (email: string) =>
    api.post("/auth/forgot-password", { email }).then((r) => r.data),
  resetPassword: (data: { email: string; reset_token: string; new_password: string }) =>
    api.post("/auth/reset-password", data).then((r) => r.data),
  me: () => api.get("/auth/me").then((r) => r.data),
};

export const emotionService = {
  analyze: (data: {
    image_base64?: string;
    frames_base64?: string[];
    manual_expression?: string;
    source_override?: string;
    save_record: boolean;
    optional_user_feedback?: string;
  }) => api.post("/emotion/analyze", data).then((r) => r.data),
  history: (params?: { expression?: string; search?: string; limit?: number }) =>
    api.get("/emotion/history", { params }).then((r) => r.data),
  latest: () => api.get("/emotion/latest").then((r) => r.data),
  deleteOne: (id: number) => api.delete(`/emotion/history/${id}`).then((r) => r.data),
  clearAll: () => api.delete("/emotion/history").then((r) => r.data),
};

export const companionService = {
  chat: (data: { message: string; selected_mood?: string }) =>
    api.post("/companion/chat", data).then((r) => r.data),
  history: () => api.get("/companion/history").then((r) => r.data),
  clearHistory: () => api.delete("/companion/history").then((r) => r.data),
  motivation: () => api.get("/companion/motivation").then((r) => r.data),
};

export const recommendationService = {
  music: (params?: { category?: string; expression?: string; language?: string; q?: string }) =>
    api.get("/recommendations/music", { params }).then((r) => r.data),
  musicHistory: (limit = 12) =>
    api.get("/recommendations/music/history", { params: { limit } }).then((r) => r.data),
  musicCategories: () =>
    api.get("/recommendations/music/categories").then((r) => r.data),
  logMusicInteraction: (data: {
    song_title: string;
    artist: string;
    album_name?: string | null;
    album_art?: string | null;
    language?: string;
    genre?: string;
    mood_category: string;
    preview_url?: string | null;
    external_url?: string;
    interaction_type: string;
  }) => api.post("/recommendations/music/interact", data).then((r) => r.data),
  activities: (params?: { mood?: string }) =>
    api.get("/recommendations/activities", { params }).then((r) => r.data),
};

export const activityService = {
  complete: (data: {
    activity_name: string;
    description?: string;
    category: string;
    duration: string;
    suggested_mood?: string;
  }) => api.post("/activities/complete", data).then((r) => r.data),
  history: () => api.get("/activities/history").then((r) => r.data),
};

export const analyticsService = {
  weekly: () => api.get("/analytics/weekly").then((r) => r.data),
  monthly: () => api.get("/analytics/monthly").then((r) => r.data),
  summary: () => api.get("/analytics/summary").then((r) => r.data),
};

export const profileService = {
  get: () => api.get("/profile").then((r) => r.data),
  update: (data: Record<string, unknown>) => api.put("/profile", data).then((r) => r.data),
  exportData: () => api.get("/profile/export").then((r) => r.data),
  deleteAccount: () => api.delete("/profile").then((r) => r.data),
};
