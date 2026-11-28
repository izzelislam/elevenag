import { useState } from "react";
import { Link } from "react-router-dom";
import { LuArrowRight, LuAudioLines, LuCopy, LuRotateCcw, LuSearch, LuSparkles } from "react-icons/lu";
import { api, ApiError, type Job, type Session, type TTSBody, type Voice, type VoiceList } from "../lib/api";
import { useFetch } from "../lib/useAsync";
import { toast } from "../store/toast";
import { useTTS } from "../store/tts";
import { Badge, Button, Card, Modal, PageHeader, Select, Slider, TextField, Loading } from "../components/ui";

const MAX = 10_000;

export function Generate() {
  const sessions = useFetch(() => api<Session[]>("/sessions"));
  const cfg = useTTS();
  const [text, setText] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<Job | null>(null);

  const sessionOpts = [
    { value: "auto", label: "Otomatis (default + auto-switch)" },
    ...(sessions.data ?? []).map((s) => ({ value: String(s.id), label: `${s.name} · ${s.status}${s.is_default ? " (default)" : ""}` })),
  ];
  // session tersimpan yang sudah dihapus -> kembali ke otomatis
  const sessionId = sessionOpts.some((o) => o.value === cfg.sessionId) || !sessions.data ? cfg.sessionId : "auto";

  function buildBody(): TTSBody {
    const body: TTSBody = { text, stability: cfg.stability, similarity: cfg.similarity };
    if (cfg.voiceId.trim()) body.voice_id = cfg.voiceId.trim();
    if (cfg.voiceName.trim()) body.voice = cfg.voiceName.trim();
    if (cfg.modelId.trim()) body.model_id = cfg.modelId.trim();
    if (sessionId !== "auto") body.session_id = Number(sessionId);
    if (cfg.webhook.trim()) body.webhook_url = cfg.webhook.trim();
    return body;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const job = await api<Job>("/tts", { method: "POST", body: JSON.stringify(buildBody()) });
      setLast(job);
      toast.ok("Job dibuat, diproses di background");
    } catch (err) {
      toast.err(err instanceof ApiError && err.status === 402 ? "Credit semua akun habis" : (err as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Buat Voice Over" desc="Teks diproses di background; pantau hasilnya di Riwayat Job. Pengaturan tersimpan otomatis di browser ini."
        actions={<Button variant="secondary" onClick={() => { cfg.reset(); toast.ok("Pengaturan dikembalikan ke default"); }}><LuRotateCcw />Reset pengaturan</Button>} />
      {sessions.data?.length === 0 && (
        <Card className="mb-4 border-amber-300 bg-amber-50 text-sm text-amber-800">
          Belum ada akun ElevenLabs. <Link to="/sessions" className="font-medium underline">Tambahkan session</Link> dulu.
        </Card>
      )}
      <form onSubmit={submit} className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card className="space-y-4">
            <TextField label="Teks" multiline required maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)}
              placeholder="Tulis teks yang akan diubah menjadi suara…"
              hint={<span className="tabular-nums">{text.length.toLocaleString("id-ID")} / {MAX.toLocaleString("id-ID")}</span>} />
            <Button type="submit" className="w-full sm:w-auto" loading={busy} disabled={!text.trim()}><LuSparkles />Generate</Button>
          </Card>
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Payload yang dikirim</h2>
              <Button type="button" size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(JSON.stringify(buildBody(), null, 2)); toast.ok("Payload disalin"); }}><LuCopy />Salin</Button>
            </div>
            <pre className="overflow-x-auto rounded-xl bg-ink p-4 text-xs leading-relaxed text-slate-300">{JSON.stringify({ ...buildBody(), text: text ? (text.length > 60 ? text.slice(0, 60) + "…" : text) : "" }, null, 2)}</pre>
          </Card>
        </div>

        <Card className="space-y-4 self-start">
          <h2 className="text-sm font-semibold">Pengaturan</h2>
          <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
            <div className="min-w-0 text-sm">
              <div className="text-xs text-slate-500">Voice</div>
              <div className="truncate font-medium">{cfg.voiceName || cfg.voiceId || "Default server"}</div>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => setPickerOpen(true)}><LuAudioLines />Pilih</Button>
          </div>
          <TextField label="Voice ID" placeholder="kosong = default server" value={cfg.voiceId} onChange={(e) => cfg.set({ voiceId: e.target.value })}
            className="[&_input]:font-mono [&_input]:text-xs" />
          <TextField label="Nama voice" placeholder="mis. Zan" value={cfg.voiceName} onChange={(e) => cfg.set({ voiceName: e.target.value })} />
          <TextField label="Model ID" placeholder="kosong = default server" value={cfg.modelId} onChange={(e) => cfg.set({ modelId: e.target.value })}
            className="[&_input]:font-mono [&_input]:text-xs" />
          <Select label="Akun" value={sessionId} onValueChange={(v) => cfg.set({ sessionId: v })} options={sessionOpts} />
          <Slider label="Stability" value={cfg.stability} onValueChange={(v) => cfg.set({ stability: v })} />
          <Slider label="Similarity" value={cfg.similarity} onValueChange={(v) => cfg.set({ similarity: v })} />
          <TextField label="Webhook URL (opsional)" type="url" placeholder="https://…" value={cfg.webhook} onChange={(e) => cfg.set({ webhook: e.target.value })} />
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
        onPick={(v) => { cfg.set({ voiceId: v.voice_id ?? "", voiceName: v.name }); setPickerOpen(false); }} />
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
