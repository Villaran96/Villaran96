#!/usr/bin/env bash
# Une vídeo + mezcla de audio y deja el MP4 listo para publicar (1080x1920, H.264, AAC).
# Uso: engine/montaje.sh proyectos/misterio-001 cine
set -euo pipefail
P="$1"; ESTILO="${2:-cine}"
ID=$(basename "$P")
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
NICHO=$(python3 -c "import json;print(json.load(open('$P/guion.json'))['nicho'])")
case "$NICHO" in misterio) CARPETA="01-Misterio";; psicologia) CARPETA="02-Psicologia";; ciencia) CARPETA="03-Ciencia";; *) CARPETA="99-Otros";; esac
DEST="$RAIZ/vault/$CARPETA/Videos"; mkdir -p "$DEST" "$RAIZ/salida"
OUT="$RAIZ/salida/${ID}_${ESTILO}.mp4"
ffmpeg -y -loglevel error -i "$P/build/video_${ESTILO}.mp4" -i "$P/build/mezcla.wav" \
  -map 0:v -map 1:a -c:v libx264 -preset slow -b:v 12M -maxrate 16M -bufsize 24M -profile:v high -pix_fmt yuv420p -r 30 \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest "$OUT"
# portada (fotograma del susto) para miniatura
T=$(python3 -c "import json;T=json.load(open('$P/build/tiempos.json'));l=[x for x in T['lineas'] if x['id']==18][0];print(l['s']+0.6)")
ffmpeg -y -loglevel error -ss "$T" -i "$OUT" -frames:v 1 -q:v 2 "$RAIZ/salida/${ID}_${ESTILO}_portada.jpg"
cp "$OUT" "$DEST/"
echo "$OUT"
