import json
from pathlib import Path

from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import jobs, webhooks
from ..config import settings
from ..db import get_db
from ..models import BrowserSession, Job, utcnow
from ..schemas import JobOut, PruneResult, TTSRequest
from ..services import InsufficientCreditError, resolve_session, usable_sessions

router = APIRouter(tags=["tts"])


def _file_size(j: Job) -> int | None:
    try:
        return Path(j.file_path).stat().st_size if j.file_path else None
    except OSError:
        return None


def _unlink_in_downloads(path: Path) -> int:
    """Hapus file hanya kalau ada di dalam folder download. Return byte yang dibebaskan."""
    root = settings.download_dir.resolve()
    try:
        p = path.resolve()
        if root not in p.parents or not p.is_file():
            return 0
        size = p.stat().st_size
        p.unlink()
        return size
    except OSError:
        return 0


def job_out(j: Job, detail: bool = False) -> JobOut:
    try:
        options = json.loads(j.options_json) if detail and j.options_json else None
    except ValueError:
        options = None
    return JobOut(
        text=j.text if detail else None,
        options=options,
        text_preview=(j.text or "")[:120],
        text_length=len(j.text or ""),
        file_size=_file_size(j),
        id=j.id,
        session_id=j.session_id,
        voice=j.voice,
        voice_id=j.voice_id,
        model_id=j.model_id,
        source=j.source,
        status=j.status,
        error=j.error,
        error_code=j.error_code,
        created_at=j.created_at,
        started_at=j.started_at,
        finished_at=j.finished_at,
        download_url=f"/jobs/{j.id}/download" if j.status == "done" else None,
        webhook_url=j.webhook_url,
        webhook_status=j.webhook_status,
        webhook_attempts=j.webhook_attempts,
        webhook_error=j.webhook_error,
    )


@router.post("/tts", response_model=JobOut, status_code=202)
async def create_tts(body: TTSRequest, db: Session = Depends(get_db)):
    """Buat voice over. Proses jalan di background; cek GET /jobs/{id}."""
    if body.session_id is not None:
        s = resolve_session(db, body.session_id)
        if s.status == "exhausted":
            raise InsufficientCreditError(f"credit session {s.id} habis")
    else:
        usable = usable_sessions(db)
        if not usable:
            if db.scalar(select(BrowserSession.id).where(BrowserSession.status == "exhausted").limit(1)):
                raise InsufficientCreditError("credit semua session sudah habis")
            s = resolve_session(db, None)  # 400 / session expired ditangani seperti biasa
        else:
            s = usable[0]
    voice_settings = {
        "stability": body.stability if body.stability is not None else settings.default_stability,
        "similarity": body.similarity if body.similarity is not None else settings.default_similarity,
        "text_focus": False,
    }
    voice, voice_id = body.voice, body.voice_id
    if not voice and not voice_id:
        voice, voice_id = settings.default_voice_name, settings.default_voice_id
    job = Job(
        session_id=s.id,
        session_pinned=body.session_id is not None,
        voice=voice or voice_id,
        voice_id=voice_id,
        model_id=body.model_id or settings.default_model_id,
        options_json=json.dumps(voice_settings),
        text=body.text,
        webhook_url=body.webhook_url or settings.webhook_url or None,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    jobs.enqueue(job.id)
    return job_out(job)


@router.get("/jobs", response_model=list[JobOut])
def list_jobs(
    status_: str | None = Query(default=None, alias="status"),
    limit: int = 50,
    db: Session = Depends(get_db),
):
    q = select(Job).order_by(Job.created_at.desc()).limit(min(limit, 200))
    if status_:
        q = q.where(Job.status == status_)
    return [job_out(j) for j in db.scalars(q)]


@router.post("/jobs/prune", response_model=PruneResult)
def prune_jobs(
    older_than_days: float = Query(default=0, ge=0, description="Hanya yang lebih lama dari N hari; 0 = semua"),
    status_: str | None = Query(default=None, alias="status", pattern="^(done|failed)$",
                                description="Batasi ke done atau failed; kosong = keduanya"),
    db: Session = Depends(get_db),
):
    """Bersihkan job selesai/gagal: hapus file audio di volume download beserta barisnya di DB.
    File yatim (ada di folder download tapi tidak punya job) ikut dihapus bila tanpa filter.
    Job queued/running tidak pernah disentuh."""
    statuses = [status_] if status_ else ["done", "failed"]
    q = select(Job).where(Job.status.in_(statuses))
    if older_than_days:
        q = q.where(Job.created_at < utcnow() - timedelta(days=older_than_days))
    jobs_deleted = files_deleted = freed = 0
    for j in db.scalars(q).all():
        if j.file_path:
            n = _unlink_in_downloads(Path(j.file_path))
            files_deleted += bool(n)
            freed += n
        db.delete(j)
        jobs_deleted += 1
    db.commit()

    orphans = 0
    if not status_ and not older_than_days and settings.download_dir.is_dir():
        keep = {Path(p).resolve() for p in db.scalars(select(Job.file_path).where(Job.file_path.is_not(None)))}
        for f in settings.download_dir.iterdir():
            if f.is_file() and f.resolve() not in keep:
                n = _unlink_in_downloads(f)
                orphans += bool(n)
                freed += n
    skipped = db.scalar(select(func.count()).select_from(Job).where(Job.status.in_(["queued", "running"]))) or 0
    return PruneResult(jobs_deleted=jobs_deleted, files_deleted=files_deleted, orphan_files_deleted=orphans,
                       bytes_freed=freed, skipped_active=skipped)


@router.delete("/jobs/{job_id}", status_code=204)
def delete_job(job_id: str, db: Session = Depends(get_db)):
    """Hapus satu job beserta file audionya (job yang sedang jalan tidak boleh)."""
    j = db.get(Job, job_id)
    if not j:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "job tidak ditemukan")
    if j.status in ("queued", "running"):
        raise HTTPException(status.HTTP_409_CONFLICT, f"job masih berjalan (status: {j.status})")
    if j.file_path:
        _unlink_in_downloads(Path(j.file_path))
    db.delete(j)
    db.commit()


@router.get("/jobs/{job_id}", response_model=JobOut)
def get_job(job_id: str, db: Session = Depends(get_db)):
    j = db.get(Job, job_id)
    if not j:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "job tidak ditemukan")
    return job_out(j, detail=True)


@router.post("/jobs/{job_id}/webhook", response_model=JobOut, status_code=202)
async def resend_webhook(
    job_id: str,
    webhook_url: str | None = Query(
        default=None, pattern=r"^https?://", description="Opsional: kirim ke URL lain (juga disimpan)"
    ),
    db: Session = Depends(get_db),
):
    """Kirim ulang webhook untuk job yang sudah selesai/gagal."""
    j = db.get(Job, job_id)
    if not j:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "job tidak ditemukan")
    if j.status not in ("done", "failed"):
        raise HTTPException(status.HTTP_409_CONFLICT, f"job belum selesai (status: {j.status})")
    if webhook_url:
        j.webhook_url = webhook_url
    if not j.webhook_url:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "job tidak punya webhook_url; kirim lewat query")
    j.webhook_status, j.webhook_attempts, j.webhook_error = "sending", 0, None
    db.commit()
    db.refresh(j)
    jobs.spawn(webhooks.notify(j.id))
    return job_out(j)


@router.get("/jobs/{job_id}/download")
def download(job_id: str, db: Session = Depends(get_db)):
    j = db.get(Job, job_id)
    if not j:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "job tidak ditemukan")
    if j.status != "done" or not j.file_path or not Path(j.file_path).exists():
        raise HTTPException(status.HTTP_409_CONFLICT, f"file belum tersedia (status: {j.status})")
    path = Path(j.file_path)
    return FileResponse(path, filename=path.name)
