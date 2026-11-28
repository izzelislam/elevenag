import { useAuth } from "../store/auth";

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

function detailMessage(d: unknown): { msg: string; code?: string } {
  if (typeof d === "string") return { msg: d };
  if (Array.isArray(d)) return { msg: d.map((x) => x?.msg ?? JSON.stringify(x)).join("; ") };
  if (d && typeof d === "object") {
    const o = d as { message?: string; code?: string };
    return { msg: o.message ?? JSON.stringify(d), code: o.code };
  }
  return { msg: "Terjadi kesalahan" };
}

async function raw(path: string, init: RequestInit = {}, keyOverride?: string): Promise<Response> {
  const key = keyOverride ?? useAuth.getState().apiKey;
  const headers = new Headers(init.headers);
  if (key) headers.set("X-API-Key", key);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "Tidak bisa terhubung ke server API");
  }
  if (res.status === 401 && !keyOverride) useAuth.getState().logout();
  if (!res.ok) {
    let body: { detail?: unknown } = {};
    try { body = await res.json(); } catch { /* bukan JSON */ }
    const { msg, code } = detailMessage(body.detail);
    throw new ApiError(res.status, msg || res.statusText, code);
  }
  return res;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await raw(path, init);
  return res.status === 204 ? (undefined as T) : res.json();
}

export const verifyKey = (key: string) => raw("/sessions", {}, key).then(() => true);

export async function downloadJob(id: string) {
  const res = await raw(`/jobs/${id}/download`);
  const cd = res.headers.get("Content-Disposition") ?? "";
  const name = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd)?.[1] ?? `${id}.mp3`;
  return { blob: await res.blob(), name: decodeURIComponent(name) };
}

export async function saveJob(id: string) {
  const { blob, name } = await downloadJob(id);
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

// ---- tipe ----
export interface Session {
  id: number; name: string; is_default: boolean; status: string;
  user_agent: string | null; cookie_count: number; has_login_storage: boolean;
  tier: string | null; credits_used: number | null; credits_limit: number | null;
  credits_remaining: number | null; credits_reset_at: string | null;
  last_checked_at: string | null; created_at: string;
}
export interface Credits {
  session_id: number; tier: string | null; used: number | null; limit: number | null;
  remaining: number | null; reset_at: string | null;
}
export interface Voice {
  voice_id: string | null; name: string; category: string | null; gender: string | null;
  accent: string | null; language: string | null; use_case: string | null;
  descriptive: string | null; preview_url: string | null;
}
export interface VoiceList { voices: Voice[]; has_more: boolean; total_count: number | null }
export interface Job {
  id: string; session_id: number | null; voice: string; voice_id: string | null;
  model_id: string | null; status: string; error: string | null; error_code: string | null;
  created_at: string; started_at: string | null; finished_at: string | null;
  download_url: string | null; text_preview: string | null; text_length: number | null;
  file_size: number | null; text?: string | null; options?: Record<string, unknown> | null; webhook_url: string | null; webhook_status: string | null;
}
export interface TTSBody {
  text: string; voice?: string; voice_id?: string; model_id?: string; session_id?: number | null;
  stability?: number; similarity?: number; webhook_url?: string;
}
export interface PruneResult {
  jobs_deleted: number; files_deleted: number; orphan_files_deleted: number;
  bytes_freed: number; skipped_active: number;
}
