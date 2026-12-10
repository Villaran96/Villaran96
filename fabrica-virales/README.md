# Fábrica de vídeos virales

Vídeos cortos verticales (TikTok, Reels y Shorts) hechos 100 % por código: personajes 3D, voz, subtítulos y sonido. No usa servicios de pago.

```
engine/            motor: voz.py · audio.py · render.mjs · escena/ (Three.js) · montaje.sh · hacer_video.sh
voces/             identidad fija de cada voz (referencia + ajustes)
proyectos/<id>/    guion.json de cada vídeo (build/ se genera)
vault/             vault de Obsidian: ideas, guiones, calendario y vídeos terminados
salida/            MP4 finales y portadas
```

Un vídeo completo:

```bash
engine/hacer_video.sh proyectos/misterio-001 cine
```

Requisitos: Node 22 con `npm install` en `engine/`, Playwright con Chromium, ffmpeg con rubberband, y un entorno de Python 3.12 con `torch` (CPU), `chatterbox-tts`, `kokoro`, `faster-whisper`, `soundfile` y `librosa`. La variable `TTS_PY` indica qué intérprete usar.
