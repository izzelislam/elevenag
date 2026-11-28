import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface TTSSettings {
  voiceId: string;     // kosong = default server
  voiceName: string;
  modelId: string;     // kosong = default server
  stability: number;
  similarity: number;
  sessionId: string;   // "auto" atau id session
  webhook: string;
}

export const defaultTTS: TTSSettings = {
  voiceId: "", voiceName: "", modelId: "", stability: 0.5, similarity: 0.75, sessionId: "auto", webhook: "",
};

interface State extends TTSSettings {
  set: (p: Partial<TTSSettings>) => void;
  reset: () => void;
}

// Disimpan di localStorage browser, jadi tetap ada setelah refresh / buka lagi.
export const useTTS = create<State>()(
  persist(
    (set) => ({ ...defaultTTS, set: (p) => set(p), reset: () => set(defaultTTS) }),
    {
      name: "elevenag-tts",
      partialize: ({ set: _s, reset: _r, ...rest }) => rest,
    },
  ),
);
