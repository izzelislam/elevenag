import { useState } from "react";
import { Link } from "react-router-dom";
import { LuActivity, LuCoins, LuGlobe, LuMic, LuRefreshCw, LuUsers } from "react-icons/lu";
import { api, type Credits, type Job, type Session } from "../lib/api";
import { useFetch } from "../lib/useAsync";
import { toast } from "../store/toast";
import { Badge, Button, Card, CreditMeter, Empty, fmtDate, PageHeader, Loading, statusTone } from "../components/ui";

const nf = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("id-ID"));

const tones = { brand: "bg-brand-50 text-brand-600", emerald: "bg-emerald-50 text-emerald-600", sky: "bg-sky-50 text-sky-600", amber: "bg-amber-50 text-amber-600" };

function Stat({ icon, label, value, sub, tone = "brand" }: { icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string; tone?: keyof typeof tones }) {
  return (
    <Card className="flex animate-fade-up items-start gap-4">
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl text-xl ${tones[tone]}`}>{icon}</span>
      <div className="min-w-0">
        <div className="text-xs font-medium text-slate-500">{label}</div>
        <div className="text-2xl font-bold tabular-nums tracking-tight">{value}</div>
        {sub && <div className="text-xs text-slate-500">{sub}</div>}
      </div>
    </Card>
  );
}

export function Dashboard() {
  const sessions = useFetch(() => api<Session[]>("/sessions"));
  const jobs = useFetch(() => api<Job[]>("/jobs?limit=200"), [], (d) => (d?.some((j) => j.status === "queued" || j.status === "running") ? 4000 : false));
  const [checking, setChecking] = useState<Set<number>>(new Set());
  const [egress, setEgress] = useState<Record<string, unknown> | null>(null);
  const [egBusy, setEgBusy] = useState(false);

  const list = sessions.data ?? [];
  const totalRemaining = list.reduce((a, s) => a + (s.credits_remaining ?? 0), 0);
  const usable = list.filter((s) => !["exhausted", "expired", "flagged"].includes(s.status)).length;
  const count = (st: string) => jobs.data?.filter((j) => j.status === st).length ?? 0;

  async function check(id: number, silent = false) {
    setChecking((s) => new Set(s).add(id));
    try {
      const c = await api<Credits>(`/credits?session_id=${id}`);
      if (!silent) toast.ok(`Sisa credit: ${nf(c.remaining)} / ${nf(c.limit)}`);
    } catch (e) { toast.err(`Session #${id}: ${(e as Error).message}`); }
    finally { setChecking((s) => { const n = new Set(s); n.delete(id); return n; }); }
  }
  async function checkAll() {
    // satu per satu: backend memproses browser per akun
    for (const s of list) await check(s.id, true);
    await sessions.reload();
    toast.ok("Semua credit diperbarui");
  }
  async function checkEgress() {
    setEgBusy(true);
    try { setEgress(await api<Record<string, unknown>>("/egress")); }
    catch (e) { toast.err((e as Error).message); }
    finally { setEgBusy(false); }
  }

  return (
    <>
      <PageHeader title="Dashboard" desc="Ringkasan credit, akun, dan job."
        actions={<Button onClick={checkAll} disabled={!list.length || checking.size > 0} loading={checking.size > 0}><LuRefreshCw />Cek semua credit</Button>} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat tone="brand" icon={<LuCoins />} label="Total sisa credit" value={nf(totalRemaining)} sub="dari data terakhir dicek" />
        <Stat tone="emerald" icon={<LuUsers />} label="Akun aktif" value={`${usable} / ${list.length}`} />
        <Stat tone="sky" icon={<LuActivity />} label="Job berjalan / antre" value={count("running") + count("queued")} />
        <Stat tone="amber" icon={<LuMic />} label="Job selesai / gagal" value={`${count("done")} / ${count("failed")}`} />
      </div>

      <h2 className="mb-3 mt-10 text-base font-semibold">Credit per akun</h2>
      {sessions.loading && !sessions.data ? <Loading />
        : !list.length ? <Empty icon={<LuUsers />}>Belum ada akun. <Link to="/sessions" className="font-medium text-brand-600 underline">Tambahkan session</Link>.</Empty>
        : (
          <div className="grid gap-3 md:grid-cols-2">
            {list.map((s) => (
              <Card key={s.id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 font-medium">{s.name}{s.is_default && <Badge tone="info">default</Badge>}</div>
                    <div className="text-xs text-slate-500">{s.tier ?? "tier ?"} · dicek {fmtDate(s.last_checked_at)}</div>
                  </div>
                  <Badge tone={statusTone(s.status)}>{s.status}</Badge>
                </div>
                <CreditMeter used={s.credits_used} limit={s.credits_limit} />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">{s.credits_reset_at ? `Reset ${fmtDate(s.credits_reset_at)}` : ""}</span>
                  <Button size="sm" variant="secondary" loading={checking.has(s.id)} onClick={async () => { await check(s.id); sessions.reload(); }}>
                    <LuRefreshCw />Cek live
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}

      <h2 className="mb-3 mt-10 text-base font-semibold">Koneksi keluar</h2>
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">
          {egress ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              {Object.entries(egress).map(([k, v]) => (<div key={k} className="contents"><dt className="text-slate-500">{k}</dt><dd className="font-mono">{String(v)}</dd></div>))}
            </dl>
          ) : <span className="text-slate-500">IP yang terlihat oleh ElevenLabs (berguna kalau memakai proxy/WARP).</span>}
        </div>
        <Button variant="secondary" loading={egBusy} onClick={checkEgress}><LuGlobe />Cek IP keluar</Button>
      </Card>
    </>
  );
}
