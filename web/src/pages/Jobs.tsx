import { useState } from "react";
import { LuBrush, LuDownload, LuPause, LuPlay, LuRefreshCw, LuSend, LuTrash2, LuChevronLeft, LuChevronRight, LuListMusic } from "react-icons/lu";
import { api, downloadJob, saveJob, type Job, type PruneResult } from "../lib/api";
import { useFetch } from "../lib/useAsync";
import { toast } from "../store/toast";
import { Badge, Button, Confirm, Empty, fmtDate, Modal, PageHeader, Select, Loading, statusTone } from "../components/ui";

const PAGE = 15;
const filters = [
  { value: "", label: "Semua status" },
  { value: "queued", label: "Antre" },
  { value: "running", label: "Berjalan" },
  { value: "done", label: "Selesai" },
  { value: "failed", label: "Gagal" },
];
const pruneStatus = [
  { value: "", label: "Selesai & gagal" },
  { value: "done", label: "Hanya selesai" },
  { value: "failed", label: "Hanya gagal" },
];
const pruneAge = [
  { value: "0", label: "Semua (tanpa batas umur)" },
  { value: "1", label: "Lebih lama dari 1 hari" },
  { value: "7", label: "Lebih lama dari 7 hari" },
  { value: "30", label: "Lebih lama dari 30 hari" },
];

const fmtSize = (n: number | null) => (n == null ? "—" : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

export function Jobs() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  // backend sudah mengurutkan created_at DESC (terbaru dulu)
  const { data, loading, reload } = useFetch(
    () => api<Job[]>(`/jobs?limit=200${status ? `&status=${status}` : ""}`),
    [status],
    (d) => (d?.some((j) => j.status === "queued" || j.status === "running") ? 3000 : false),
  );
  const [playing, setPlaying] = useState<{ id: string; url: string } | null>(null);
  const [del, setDel] = useState<Job | null>(null);
  const [pruneOpen, setPruneOpen] = useState(false);
  const [detail, setDetail] = useState<Job | null>(null);

  const rows = data ?? [];
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const cur = Math.min(page, pages - 1);
  const view = rows.slice(cur * PAGE, cur * PAGE + PAGE);

  async function play(id: string) {
    if (playing?.id === id) return setPlaying(null);
    try {
      const { blob } = await downloadJob(id);
      if (playing) URL.revokeObjectURL(playing.url);
      setPlaying({ id, url: URL.createObjectURL(blob) });
    } catch (e) { toast.err((e as Error).message); }
  }
  async function resend(id: string) {
    try { await api(`/jobs/${id}/webhook`, { method: "POST" }); toast.ok("Webhook dikirim ulang"); reload(); }
    catch (e) { toast.err((e as Error).message); }
  }

  return (
    <>
      <PageHeader title="Riwayat Job" desc="Terbaru di atas. Diperbarui otomatis selama ada job berjalan."
        actions={
          <div className="flex items-end gap-2">
            <Select value={status} onValueChange={(v) => { setStatus(v); setPage(0); }} options={filters} className="w-40" />
            <Button variant="secondary" onClick={reload}><LuRefreshCw />Muat ulang</Button>
            <Button variant="danger" onClick={() => setPruneOpen(true)}><LuBrush />Prune</Button>
          </div>
        } />

      {loading && !data ? <Loading />
        : !rows.length ? <Empty icon={<LuListMusic />}>Belum ada job. Buat voice pertamamu di menu <b>Buat Voice</b>.</Empty>
        : (
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,.04),0_4px_16px_-8px_rgba(15,23,42,.08)] animate-fade-up">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    {["Waktu", "Status", "Voice", "Teks", "Ukuran", "Webhook", "Aksi"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {view.map((j) => (
                    <JobRow key={j.id} j={j} playing={playing?.id === j.id} onPlay={() => play(j.id)} onResend={() => resend(j.id)} onDelete={() => setDel(j)} onOpen={() => setDetail(j)} />
                  ))}
                  {playing && view.some((j) => j.id === playing.id) && (
                    <tr><td colSpan={7} className="bg-slate-50 px-4 py-3"><audio controls autoPlay src={playing.url} className="w-full" /></td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2.5 text-sm text-slate-500">
              <span>{rows.length} job · hal {cur + 1}/{pages}</span>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" disabled={cur === 0} onClick={() => setPage(cur - 1)} aria-label="Sebelumnya"><LuChevronLeft /></Button>
                <Button size="sm" variant="ghost" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} aria-label="Berikutnya"><LuChevronRight /></Button>
              </div>
            </div>
          </div>
        )}

      <Confirm open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Hapus job ini?"
        description="Baris job dan file audionya di volume download akan dihapus permanen."
        onConfirm={async () => {
          try { await api(`/jobs/${del!.id}`, { method: "DELETE" }); toast.ok("Job dihapus"); reload(); }
          catch (e) { toast.err((e as Error).message); }
        }} />
      <JobDetail job={detail} onClose={() => setDetail(null)} />
      <PruneDialog open={pruneOpen} onOpenChange={setPruneOpen} onDone={() => { setPage(0); reload(); }} />
    </>
  );
}

function JobRow({ j, playing, onPlay, onResend, onDelete, onOpen }:
  { j: Job; playing: boolean; onPlay: () => void; onResend: () => void; onDelete: () => void; onOpen: () => void }) {
  const active = j.status === "queued" || j.status === "running";
  return (
    <tr className="cursor-pointer align-top hover:bg-slate-50/60" onClick={onOpen}>
      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
        {fmtDate(j.created_at)}
        <div className="font-mono text-xs text-slate-400">{j.id.slice(0, 8)}{j.session_id != null && ` · #${j.session_id}`}</div>
      </td>
      <td className="px-4 py-3">
        <Badge tone={statusTone(j.status)}>{j.status}</Badge>
        {j.error && <div className="mt-1 max-w-48 truncate text-xs text-red-600" title={j.error}>{j.error}</div>}
      </td>
      <td className="max-w-40 truncate px-4 py-3 font-medium" title={j.voice}>{j.voice}</td>
      <td className="max-w-64 px-4 py-3 text-slate-600">
        <div className="truncate" title={j.text_preview ?? ""}>{j.text_preview}</div>
        <div className="text-xs text-slate-400">{j.text_length?.toLocaleString("id-ID")} karakter</div>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{fmtSize(j.file_size)}</td>
      <td className="px-4 py-3">
        {j.webhook_url ? <Badge tone={j.webhook_status === "sent" ? "ok" : j.webhook_status === "failed" ? "err" : "mute"}>{j.webhook_status ?? "—"}</Badge> : <span className="text-slate-400">—</span>}
      </td>
      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex gap-1">
          {j.status === "done" && j.file_size != null && <>
            <Button size="sm" variant="ghost" onClick={onPlay} aria-label="Putar" title="Putar">{playing ? <LuPause /> : <LuPlay />}</Button>
            <Button size="sm" variant="ghost" onClick={() => saveJob(j.id).catch((e) => toast.err(e.message))} aria-label="Unduh" title="Unduh"><LuDownload /></Button>
          </>}
          {j.webhook_url && !active && <Button size="sm" variant="ghost" onClick={onResend} aria-label="Kirim ulang webhook" title="Kirim ulang webhook"><LuSend /></Button>}
          <Button size="sm" variant="ghost" className="text-red-600" disabled={active} onClick={onDelete} aria-label="Hapus" title="Hapus"><LuTrash2 /></Button>
        </div>
      </td>
    </tr>
  );
}

function PruneDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const [st, setSt] = useState("");
  const [age, setAge] = useState("0");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    const p = new URLSearchParams();
    if (st) p.set("status", st);
    if (age !== "0") p.set("older_than_days", age);
    try {
      const r = await api<PruneResult>(`/jobs/prune?${p}`, { method: "POST" });
      toast.ok(`${r.jobs_deleted} job & ${r.files_deleted + r.orphan_files_deleted} file dihapus (${fmtSize(r.bytes_freed)} dibebaskan)`);
      onOpenChange(false);
      onDone();
    } catch (e) { toast.err((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Prune data"
      description="Menghapus file audio di volume download beserta riwayat job-nya. Job antre/berjalan tidak disentuh. Tidak bisa dibatalkan.">
      <div className="space-y-4">
        <Select label="Status" value={st} onValueChange={setSt} options={pruneStatus} />
        <Select label="Umur" value={age} onValueChange={setAge} options={pruneAge} />
        {!st && age === "0" && <p className="text-xs text-slate-500">Tanpa filter, file yatim di folder download (tanpa job) ikut dibersihkan.</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button variant="danger" loading={busy} onClick={run}><LuBrush />Prune sekarang</Button>
        </div>
      </div>
    </Modal>
  );
}

function Row({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="grid grid-cols-3 gap-3 py-2.5 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className={`col-span-2 min-w-0 break-words ${mono ? "font-mono text-xs" : ""}`}>{children ?? "—"}</dd>
    </div>
  );
}

function JobDetail({ job, onClose }: { job: Job | null; onClose: () => void }) {
  // daftar hanya membawa cuplikan teks; detail lengkap (teks penuh + opsi) diambil per job
  const { data } = useFetch(() => (job ? api<Job>(`/jobs/${job.id}`) : Promise.resolve(null)), [job?.id]);
  const j = data && job && data.id === job.id ? data : job;
  return (
    <Modal open={!!job} onOpenChange={(o) => !o && onClose()} wide title="Detail job" description={job ? `ID ${job.id}` : undefined}>
      {j && (
        <>
          <dl className="divide-y divide-slate-100">
            <Row label="Status"><Badge tone={statusTone(j.status)}>{j.status}</Badge></Row>
            {j.error && <Row label="Error"><span className="text-red-600">{j.error}</span>{j.error_code && <span className="ml-2 text-xs text-slate-400">({j.error_code})</span>}</Row>}
            <Row label="Voice">{j.voice}</Row>
            <Row label="Voice ID" mono>{j.voice_id}</Row>
            <Row label="Model ID" mono>{j.model_id}</Row>
            <Row label="Session">{j.session_id != null ? `#${j.session_id}` : null}</Row>
            <Row label="Stability / Similarity">{j.options ? `${j.options.stability ?? "—"} / ${j.options.similarity ?? "—"}` : null}</Row>
            <Row label="Dibuat">{fmtDate(j.created_at)}</Row>
            <Row label="Mulai">{fmtDate(j.started_at)}</Row>
            <Row label="Selesai">{fmtDate(j.finished_at)}</Row>
            <Row label="Ukuran file">{fmtSize(j.file_size)}</Row>
            <Row label="Webhook" mono>{j.webhook_url}{j.webhook_url && <span className="ml-2 font-sans"><Badge tone={j.webhook_status === "sent" ? "ok" : j.webhook_status === "failed" ? "err" : "mute"}>{j.webhook_status ?? "—"}</Badge></span>}</Row>
          </dl>
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between text-sm text-slate-500">
              <span>Teks ({j.text_length?.toLocaleString("id-ID")} karakter)</span>
            </div>
            <div className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{j.text ?? j.text_preview}</div>
          </div>
          <div className="mt-5 flex justify-end"><Button variant="secondary" onClick={onClose}>Tutup</Button></div>
        </>
      )}
    </Modal>
  );
}
