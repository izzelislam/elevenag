import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";

interface AuthState {
  apiKey: string | null;
  remember: boolean;
  login: (key: string, remember: boolean) => void;
  logout: () => void;
}

const NAME = "elevenag-auth";
const safe = <T,>(fn: () => T): T | null => { try { return fn(); } catch { return null; } };

// remember=true -> localStorage (tetap login walau browser ditutup); false -> sessionStorage (hilang saat tab ditutup)
const storage: PersistStorage<Pick<AuthState, "apiKey" | "remember">> = {
  getItem: (n) => {
    const v = safe(() => localStorage.getItem(n) ?? sessionStorage.getItem(n));
    return v ? JSON.parse(v) : null;
  },
  setItem: (n, v) => {
    const [keep, drop] = v.state.remember ? [localStorage, sessionStorage] : [sessionStorage, localStorage];
    safe(() => { keep.setItem(n, JSON.stringify(v)); drop.removeItem(n); });
  },
  removeItem: (n) => { safe(() => { localStorage.removeItem(n); sessionStorage.removeItem(n); }); },
};

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      apiKey: null,
      remember: true,
      login: (apiKey, remember) => set({ apiKey, remember }),
      logout: () => set({ apiKey: null }),
    }),
    { name: NAME, storage, partialize: (s) => ({ apiKey: s.apiKey, remember: s.remember }) },
  ),
);
