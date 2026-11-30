import { useState } from "react";
import { LuCoins, LuKeyRound, LuPlus, LuPower, LuStar, LuTrash2 } from "react-icons/lu";
import { api, type Credits, type Session } from "../lib/api";
import { useFetch } from "../lib/useAsync";
import { toast } from "../store/toast";
import { useAuth } from "../store/auth";
import { Badge, Button, Card, Confirm, CreditMeter, Empty, fmtDate, Modal, PageHeader, Loading, statusTone, Switch, TextField } from "../components/ui";

export function Sessions() {
  const { data, loading, reload } = useFetch(() => api<Session[]>("/sessions"));
  const [form, setForm] = useState<{ mode: "new" } | { mode: "update"; s: Session } | null>(null);
  const [del, setDel] = useState<Session | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function act(id: number, fn: () => Promise<unknown>, okMsg: string | ((r: any) => string)) {
    setBusyId(id);
    try { const r = await fn(); toast.ok(typeof okMsg === "function" ? okMsg(r) : okMsg); await reload(); }
    catch (e) { toast.err((e as Error).message); }
    finally { setBusyId(null); }
  }

  return (
    <>
      <PageHeader title="Akun / Session" desc="Akun ElevenLabs yang dipakai untuk generate. Data login tidak pernah ditampilkan."
        actions={<Button onClick={() => setForm({ mode: "new" })}><LuPlus />Tambah akun</Button>} />
      {loading && !data ? <Loading />
        : !data?.length ? <Empty icon={<LuKeyRound />}>Belum ada akun. Klik <b>Tambah akun</b> untuk mulai.</Empty>
        : (
          <div className="grid gap-3 md:grid-cols-2">
            {data.map((s) => (
              <Card key={s.id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 font-medium">{s.name}{s.is_default && <Badge tone="info">default</Badge>}</div>
                    <div className="mt-0.5 text-xs text-slate-500">{s.tier ?? "tier ?"} · dicek {fmtDate(s.last_checked_at)}</div>
                  </div>
                  <Badge tone={statusTone(s.status)}>{s.status}</Badge>
                </div>
                <CreditMeter used={s.credits_used} limit={s.credits_limit} />
                {s.credits_reset_at && <p className="text-xs text-slate-500">Reset {fmtDate(s.credits_reset_at)}</p>}
                {!s.has_login_storage && <p className="text-xs text-amber-700">Belum ada data login (storage).</p>}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" loading={busyId === s.id} onClick={() => act(s.id, () => api<Credits>(`/credits?session_id=${s.id}`), (c: Credits) => `Sisa credit: ${c.remaining?.toLocaleString("id-ID") ?? "—"} / ${c.limit?.toLocaleString("id-ID") ?? "—"}`)}><LuCoins />Cek credit</Button>
                  {!s.is_default && <Button size="sm" variant="secondary" onClick={() => act(s.id, () => api(`/sessions/${s.id}/default`, { method: "POST" }), "Dijadikan default")}><LuStar />Jadikan default</Button>}
                  {(s.status === "exhausted" || s.status === "expired" || s.status === "flagged") && <Button size="sm" variant="secondary" onClick={() => act(s.id, () => api(`/sessions/${s.id}/reactivate`, { method: "POST" }), "Diaktifkan lagi")}><LuPower />Aktifkan</Button>}
                  <Button size="sm" variant="secondary" onClick={() => setForm({ mode: "update", s })}><LuKeyRound />Perbarui login</Button>
                  <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setDel(s)}><LuTrash2 />Hapus</Button>
                </div>
              </Card>
            ))}
          </div>
        )}

      <SessionForm state={form} onClose={() => setForm(null)} onDone={() => { setForm(null); reload(); }} />
      <Confirm open={!!del} onOpenChange={(o) => !o && setDel(null)} title={`Hapus “${del?.name}”?`}
        description="Data login akun ini akan dihapus dari server." onConfirm={() => act(del!.id, () => api(`/sessions/${del!.id}`, { method: "DELETE" }), "Session dihapus")} />
    </>
  );
}

function SessionForm({ state, onClose, onDone }: { state: { mode: "new" } | { mode: "update"; s: Session } | null; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState("");
  const [payload, setPayload] = useState("");
  const [makeDefault, setMakeDefault] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isNew = state?.mode === "new";

  async function copySnippet() {
    try {
      const q = isNew && name.trim() ? `?name=${encodeURIComponent(name.trim())}${makeDefault ? "&set_default=true" : ""}` : "";
      const res = await fetch(`/api/sessions/snippet${q}`, { headers: { "X-API-Key": useAuth.getState().apiKey ?? "" } });
      await navigator.clipboard.writeText(await res.text());
      toast.ok("Snippet disalin. Paste di Console tab elevenlabs.io");
    } catch (e) { toast.err((e as Error).message); }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      let body: Record<string, unknown>;
      try { body = JSON.parse(payload); } catch { throw new Error("Payload bukan JSON valid"); }
      if (state?.mode === "new") {
        await api("/sessions", { method: "POST", body: JSON.stringify({ ...body, name: name.trim() || body.name, set_default: makeDefault || body.set_default }) });
      } else if (state) {
        await api(`/sessions/${state.s.id}/login`, { method: "PUT", body: JSON.stringify(body) });
      }
      toast.ok("Tersimpan");
      setName(""); setPayload(""); setMakeDefault(false);
      onDone();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <Modal open={!!state} onOpenChange={(o) => !o && onClose()} wide
      title={isNew ? "Tambah akun" : `Perbarui login “${state?.mode === "update" ? state.s.name : ""}”`}
      description="Login ElevenLabs disimpan di IndexedDB, jadi perlu snippet Console untuk mengambilnya.">
      <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-slate-600">
        <li>Login ke elevenlabs.io di Chrome, buka DevTools → Console.</li>
        <li><button type="button" onClick={copySnippet} className="font-medium text-brand-600 underline">Salin snippet</button> lalu paste di Console, Enter.</li>
        <li>Klik <b>Salin payload</b> di pojok kanan bawah halaman, paste di bawah.</li>
      </ol>
      <form onSubmit={submit} className="space-y-4">
        {isNew && <>
          <TextField label="Nama akun" required value={name} onChange={(e) => setName(e.target.value)} />
          <Switch label="Jadikan default" checked={makeDefault} onCheckedChange={setMakeDefault} />
        </>}
        <TextField label="Payload (JSON)" multiline required value={payload} onChange={(e) => setPayload(e.target.value)} error={error}
          className="[&_textarea]:font-mono [&_textarea]:text-xs" />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Batal</Button>
          <Button type="submit" loading={busy} disabled={!payload.trim() || (isNew && !name.trim() && !payload.includes('"name"'))}>Simpan</Button>
        </div>
      </form>
    </Modal>
  );
}
