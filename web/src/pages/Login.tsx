import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { LuCoins, LuKeyRound, LuLogIn, LuMic, LuShieldCheck } from "react-icons/lu";
import { ApiError, verifyKey } from "../lib/api";
import { useAuth } from "../store/auth";
import { Logo } from "../components/Layout";
import { Button, Switch, TextField } from "../components/ui";

const perks = [
  { icon: LuMic, t: "Voice over otomatis", d: "Kirim teks, hasilnya diproses di background." },
  { icon: LuCoins, t: "Multi akun & auto-switch", d: "Credit habis? Pindah ke akun berikutnya otomatis." },
  { icon: LuShieldCheck, t: "Terlindungi API key", d: "Semua akses wajib login." },
];

export function Login() {
  const { apiKey, login } = useAuth();
  const loc = useLocation();
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [remember, setRemember] = useState(true);

  if (apiKey) return <Navigate to={(loc.state as { from?: string } | null)?.from ?? "/"} replace />;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      await verifyKey(key.trim());
      login(key.trim(), remember);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? "API key salah" : (err as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-ink p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -left-24 -top-24 size-96 rounded-full bg-brand-600/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-16 size-96 rounded-full bg-violet-600/30 blur-3xl" />
        <div className="relative"><Logo dark /></div>
        <div className="relative space-y-8">
          <h2 className="max-w-md text-4xl font-bold leading-tight tracking-tight">Voice over, <span className="bg-gradient-to-r from-brand-400 to-violet-400 bg-clip-text text-transparent">tanpa ribet.</span></h2>
          <ul className="space-y-5">
            {perks.map((p) => (
              <li key={p.t} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-xl text-brand-400 ring-1 ring-white/10"><p.icon /></span>
                <div><div className="font-medium">{p.t}</div><div className="text-sm text-slate-400">{p.d}</div></div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">ElevenLabs Automation</p>
      </div>

      <div className="grid place-items-center p-6">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-brand-50 text-2xl text-brand-600"><LuKeyRound /></span>
          <h1 className="text-2xl font-bold tracking-tight">Selamat datang</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">Masukkan API key untuk mengakses dashboard.</p>
          <form onSubmit={submit} className="space-y-4">
            <TextField label="API key" type="password" autoComplete="current-password" autoFocus required
              placeholder="••••••••••••" value={key} onChange={(e) => setKey(e.target.value)} error={error} />
            <Switch label="Ingat saya di perangkat ini" checked={remember} onCheckedChange={setRemember} />
            <Button type="submit" className="w-full" loading={busy} disabled={!key.trim()}><LuLogIn />Masuk</Button>
          </form>
        </div>
      </div>
    </div>
  );
}
