# Cómo se hace un vídeo

1. **Guion:** `proyectos/<id>/guion.json` (una entrada por frase: texto, pausa, emoción, efecto). Copia también el texto en `NN-Nicho/Guiones/<id>.md`.
2. **Comando único:**
   ```
   engine/hacer_video.sh proyectos/<id> cine
   ```
   - `engine/voz.py`: genera cada frase con la voz fija, comprueba con Whisper que se entiende (si no, la repite) y saca los tiempos de cada palabra.
   - `engine/audio.py`: ambiente, pasos, latido, golpe del susto (todo sintetizado, sin copyright) y mezcla a -14 LUFS.
   - `engine/render.mjs`: renderiza la escena 3D (Three.js) fotograma a fotograma con los subtítulos.
   - `engine/montaje.sh`: une vídeo y audio → `salida/<id>_cine.mp4` + portada, y copia el MP4 a `NN-Nicho/Videos/`.
3. **Publicar** con el texto de la nota del guion, en las horas del [[Calendario]].

Estilos disponibles: `cine` (recomendado), `clasico` (low-poly como las cuentas de referencia), `pesadilla` (verdoso, más grano).

Coste por vídeo: 0 € (todo local). Tiempo: ~10 min de voz + ~15 min de render.
