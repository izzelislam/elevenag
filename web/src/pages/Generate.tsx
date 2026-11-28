import { useState } from "react";
import { Link } from "react-router-dom";
import { LuArrowRight, LuAudioLines, LuSearch, LuSparkles, LuX } from "react-icons/lu";
import { api, ApiError, type Job, type Session, type TTSBody, type Voice, type VoiceList } from "../lib/api";
import { useFetch } from "../lib/useAsync";
import { toast } from "../store/toast";
import { Badge, Button, Card, Modal, PageHeader, Select, Slider, TextField, Loading } from "../components/ui";

const MAX = 10_000;

export function Generate() {
  const sessions = useFetch(() => api<Session[]>("/sessions"));
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<Voice | null>(null);
  const [sessionId, setSessionId] = useState("auto");
  const [stability, setStability] = useState(0.5);
  const [similarity, setSimilarity] = useState(0.75);
  const [webhook, setWebhook] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<Job | null>(null);

  const sessionOpts = [
    { value: "auto", label: "Otomatis (default + auto-switch)" },
    ...(sessions.data ?? []).map((s) => ({ value: String(s.id), label: `${s.name} · ${s.status}${s.is_default ? " (default)" : ""}` })),
  ];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const body: TTSBody = { text, stability, similarity };
    if (voice?.voice_id) { body.voice_id = voice.voice_id; body.voice = voice.name; }
    if (sessionId !== "auto") body.session_id = Number(sessionId);
    if (webhook.trim()) body.webhook_url = webhook.trim();
    try {
      const job = await api<Job>("/tts", { method: "POST", body: JSON.stringify(body) });
      setLast(job);
      toast.ok("Job dibuat, diproses di background");
    } catch (err) {
      toast.err(err instanceof ApiError && err.status === 402 ? "Credit semua akun habis" : (err as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Buat Voice Over" desc="Teks diproses di background; pantau hasilnya di Riwayat Job." />
      {sessions.data?.length === 0 && (
        <Card className="mb-4 border-amber-300 bg-amber-50 text-sm text-amber-800">
          Belum ada akun ElevenLabs. <Link to="/sessions" className="font-medium underline">Tambahkan session</Link> dulu.
        </Card>
      )}
      <form onSubmit={submit} className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-4 lg:col-span-2">
          <TextField label="Teks" multiline required maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)}
            placeholder="Tulis teks yang akan diubah menjadi suara…"
            hint={<span className="tabular-nums">{text.length.toLocaleString("id-ID")} / {MAX.toLocaleString("id-ID")}</span>} />
          <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3">
            <div className="min-w-0 text-sm">
              <div className="text-slate-500">Voice</div>
              <div className="truncate font-medium">{voice ? voice.name : "Default server"}</div>
            </div>
            <div className="flex gap-2">
              {voice && <Button type="button" variant="ghost" size="sm" onClick={() => setVoice(null)}><LuX />Reset</Button>}
              <Button type="button" variant="secondary" size="sm" onClick={() => setPickerOpen(true)}><LuAudioLines />Pilih voice</Button>
            </div>
          </div>
        </Card>
        <Card className="space-y-4">
          <Select label="Akun" value={sessionId} onValueChange={setSessionId} options={sessionOpts} />
          <Slider label="Stability" value={stability} onValueChange={setStability} />
          <Slider label="Similarity" value={similarity} onValueChange={setSimilarity} />
          <TextField label="Webhook URL (opsional)" type="url" placeholder="https://…" value={webhook} onChange={(e) => setWebhook(e.target.value)} />
          <Button type="submit" className="w-full" loading={busy} disabled={!text.trim()}><LuSparkles />Generate</Button>
        </Card>
      </form>

      {last && (
        <Card className="mt-4 flex items-center justify-between gap-3">
          <div className="text-sm">
            Job terakhir <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{last.id.slice(0, 8)}</code> · <Badge tone="info">{last.status}</Badge>
          </div>
          <Link to="/jobs" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">Lihat riwayat <LuArrowRight /></Link>
        </Card>
      )}

      <VoicePicker open={pickerOpen} onOpenChange={setPickerOpen} sessionId={sessionId === "auto" ? null : Number(sessionId)}
        onPick={(v) => { setVoice(v); setPickerOpen(false); }} />
    </>
  );
}

function VoicePicker({ open, onOpenChange, onPick, sessionId }:
  { open: boolean; onOpenChange: (o: boolean) => void; onPick: (v: Voice) => void; sessionId: number | null }) {
  const [q, setQ] = useState("");
  const [lang, setLang] = useState("id");
  const [data, setData] = useState<VoiceList | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function search(e?: React.FormEvent) {
    e?.preventDefault();
    setLoading(true); setErr("");
    const p = new URLSearchParams({ language: lang, page_size: "30" });
    if (q.trim()) p.set("search", q.trim());
    if (sessionId != null) p.set("session_id", String(sessionId));
    try { setData(await api<VoiceList>(`/voices?${p}`)); }
    catch (e2) { setErr((e2 as Error).message); }
    finally { setLoading(false); }
  }

  return (
    <Modal open={open} onOpenChange={(o) => { onOpenChange(o); if (o && !data) search(); }} wide
      title="Pilih voice" description="Dicari lewat browser ElevenLabs, bisa memakan beberapa detik.">
      <form onSubmit={search} className="mb-3 flex items-end gap-2">
        <TextField label="Nama" className="flex-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder="mis. zan" />
        <TextField label="Bahasa" className="w-20" value={lang} onChange={(e) => setLang(e.target.value)} placeholder="id" />
        <Button type="submit" loading={loading}><LuSearch />Cari</Button>
      </form>
      {err && <p className="mb-2 text-sm text-red-600">{err}</p>}
      {loading && !data && <Loading />}
      <ul className="max-h-96 divide-y divide-slate-100 overflow-auto">
        {data?.voices.map((v) => (
          <li key={v.voice_id ?? v.name} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{v.name}</div>
              <div className="truncate text-xs text-slate-500">{[v.gender, v.accent, v.use_case, v.descriptive].filter(Boolean).join(" · ")}</div>
            </div>
            {v.preview_url && <audio controls preload="none" src={v.preview_url} className="h-8 w-40 shrink-0" />}
            <Button size="sm" variant="secondary" disabled={!v.voice_id} onClick={() => onPick(v)}>Pilih</Button>
          </li>
        ))}
        {data && data.voices.length === 0 && <li className="p-6 text-center text-sm text-slate-500">Tidak ada voice ditemukan.</li>}
      </ul>
    </Modal>
  );
}
