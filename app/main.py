import logging
from contextlib import asynccontextmanager

from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.staticfiles import StaticFiles

from . import jobs
from .auth import require_api_key
from .browser import browser_manager
from .config import settings
from .db import init_db
from .routers import account, sessions, tts

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    if not settings.api_key_set:
        raise RuntimeError("API_KEYS belum diisi di .env")
    settings.download_dir.mkdir(parents=True, exist_ok=True)
    init_db()
    jobs.fail_stale_jobs()
    yield
    await browser_manager.stop()


app = FastAPI(title="ElevenLabs Automation API", version="0.1.0", lifespan=lifespan)

protected = [Depends(require_api_key)]
app.include_router(sessions.router, dependencies=protected)
app.include_router(account.router, dependencies=protected)
app.include_router(tts.router, dependencies=protected)


@app.get("/health", tags=["meta"])
def health():
    return {"ok": True}


class _StripApiPrefix:
    """UI memanggil /api/*; API aslinya ada di root. Awalan /api dibuang sebelum routing."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] in ("http", "websocket"):
            path = scope["path"]
            if path == "/api" or path.startswith("/api/"):
                scope = dict(scope, path=path[4:] or "/")
                if scope.get("raw_path"):
                    scope["raw_path"] = scope["raw_path"][4:] or b"/"
        await self.app(scope, receive, send)


# UI (hasil build web/) dilayani dari container yang sama kalau foldernya ada.
_ui_dir = Path(__file__).resolve().parent.parent / "web_dist"
if _ui_dir.is_dir():
    app.mount("/", StaticFiles(directory=_ui_dir, html=True), name="ui")
    app.add_middleware(_StripApiPrefix)
