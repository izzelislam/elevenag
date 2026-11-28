import { LuCircleAlert, LuCircleCheck, LuX } from "react-icons/lu";
import { useToast } from "../store/toast";

export function Toaster() {
  const { items, dismiss } = useToast();
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} role="status"
          className="flex animate-slide-in items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-sm shadow-xl shadow-slate-900/10">
          <span className={`mt-0.5 text-lg ${t.kind === "ok" ? "text-emerald-500" : "text-red-500"}`}>
            {t.kind === "ok" ? <LuCircleCheck /> : <LuCircleAlert />}
          </span>
          <p className="flex-1 break-words text-slate-700">{t.text}</p>
          <button onClick={() => dismiss(t.id)} aria-label="Tutup" className="text-slate-400 hover:text-slate-600"><LuX /></button>
        </div>
      ))}
    </div>
  );
}
