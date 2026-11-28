import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { LuAudioWaveform, LuLayoutDashboard, LuListMusic, LuLogOut, LuMic, LuUsers } from "react-icons/lu";
import { useAuth } from "../store/auth";
import { Confirm } from "./ui";

const nav = [
  { to: "/", label: "Dashboard", icon: LuLayoutDashboard, end: true },
  { to: "/generate", label: "Buat Voice", icon: LuMic },
  { to: "/jobs", label: "Riwayat Job", icon: LuListMusic },
  { to: "/sessions", label: "Akun", icon: LuUsers },
];

export function Logo({ dark }: { dark?: boolean }) {
  return (
    <div className={`flex items-center gap-2.5 text-lg font-bold tracking-tight ${dark ? "text-white" : ""}`}>
      <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-violet-600 text-xl text-white shadow-lg shadow-brand-600/40"><LuAudioWaveform /></span>
      Elevenag
    </div>
  );
}

export function Layout() {
  const doLogout = useAuth((s) => s.logout);
  const [confirmOut, setConfirmOut] = useState(false);
  const logout = () => setConfirmOut(true);
  return (
    <div className="min-h-screen md:flex">
      <aside className="flex flex-col bg-ink text-slate-300 md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0">
        <div className="flex items-center justify-between px-5 py-4 md:py-6">
          <Logo dark />
          <button onClick={logout} aria-label="Keluar" className="rounded-lg p-2 text-lg text-slate-400 hover:bg-white/10 hover:text-white md:hidden"><LuLogOut /></button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:pb-0">
          <p className="mb-1 hidden px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 md:block">Menu</p>
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}
              className={({ isActive }) =>
                `flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? "bg-white/10 text-white ring-1 ring-white/10" : "text-slate-400 hover:bg-white/5 hover:text-slate-200"}`}>
              {({ isActive }) => (<><n.icon className={`text-lg ${isActive ? "text-brand-400" : ""}`} />{n.label}</>)}
            </NavLink>
          ))}
        </nav>
        <div className="hidden border-t border-white/10 p-3 md:block">
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-white">
            <LuLogOut className="text-lg" />Keluar
          </button>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-10"><Outlet /></main>
      <Confirm open={confirmOut} onOpenChange={setConfirmOut} title="Keluar dari Elevenag?"
        description="Kamu perlu memasukkan API key lagi untuk masuk." confirmLabel="Keluar" onConfirm={doLogout} />
    </div>
  );
}
