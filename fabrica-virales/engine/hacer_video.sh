#!/usr/bin/env bash
# Cadena completa: guion.json -> voz -> sonido -> render 3D -> MP4 final en salida/ y en el vault.
# Uso: engine/hacer_video.sh proyectos/misterio-001 [cine|clasico|pesadilla]
set -euo pipefail
P="$1"; ESTILO="${2:-cine}"
PY=${TTS_PY:-/home/user/tts/.venv/bin/python}
cd "$(dirname "$0")/.."
$PY engine/voz.py "$P"
$PY engine/audio.py "$P"
node engine/render.mjs "$P" --estilo "$ESTILO" --hilos 4
engine/montaje.sh "$P" "$ESTILO"
