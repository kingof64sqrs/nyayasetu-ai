#!/usr/bin/env bash
set -euo pipefail

# Start NyayaSetu backend using uv.
# Usage:
#   ./start_backkend.sh            # defaults to port 8000
#   ./start_backkend.sh 8001       # custom port

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
PORT="${1:-8000}"
HOST="0.0.0.0"

if ! command -v uv >/dev/null 2>&1; then
  echo "Error: uv is not installed or not in PATH."
  echo "Install from: https://docs.astral.sh/uv/getting-started/installation/"
  exit 1
fi

if [[ ! -d "$BACKEND_DIR" ]]; then
  echo "Error: backend directory not found at $BACKEND_DIR"
  exit 1
fi

if [[ ! -f "$BACKEND_DIR/pyproject.toml" ]]; then
  echo "Error: pyproject.toml not found in $BACKEND_DIR"
  exit 1
fi

cd "$BACKEND_DIR"

echo "Syncing backend dependencies with uv..."
uv sync

echo "Starting backend on $HOST:$PORT"
exec uv run uvicorn main:app --host "$HOST" --port "$PORT" --reload
