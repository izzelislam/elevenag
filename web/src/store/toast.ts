import { create } from "zustand";

export interface ToastItem { id: number; kind: "ok" | "err"; text: string }
interface ToastState {
  items: ToastItem[];
  push: (kind: ToastItem["kind"], text: string) => void;
  dismiss: (id: number) => void;
}
let n = 0;
export const useToast = create<ToastState>((set, get) => ({
  items: [],
  push: (kind, text) => {
    const id = ++n;
    set((s) => ({ items: [...s.items, { id, kind, text }] }));
    setTimeout(() => get().dismiss(id), 5000);
  },
  dismiss: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
}));
export const toast = {
  ok: (t: string) => useToast.getState().push("ok", t),
  err: (t: string) => useToast.getState().push("err", t),
};
