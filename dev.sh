#!/usr/bin/env bash
# Jalankan backend (FastAPI :8000) dan frontend (Vite :5173) sekaligus. Ctrl+C menghentikan keduanya.
set -euo pipefail
cd "$(dirname "$0")"

[ -d .venv ] || { echo "Buat venv dulu: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/playwright install chromium"; exit 1; }
[ -d web/node_modules ] || (cd web && npm install)

pids=()
cleanup() { trap - INT TERM EXIT; kill "${pids[@]}" 2>/dev/null || true; wait 2>/dev/null || true; }
trap cleanup INT TERM EXIT

.venv/bin/uvicorn app.main:app --reload --port 8000 & pids+=($!)
(cd web && npm run dev) & pids+=($!)

echo "Backend  : http://localhost:8000/docs"
echo "Frontend : http://localhost:5173"
wait -n
