"""Genera la locución de un guion con la voz fija del nicho.

Uso:  python engine/voz.py proyectos/misterio-001

Salida en la carpeta del proyecto:
  build/voz.wav        locución completa (48 kHz mono)
  build/tiempos.json   inicio/fin de cada línea y de cada palabra (para subtítulos y escenas)
"""
import difflib, json, os, random, re, subprocess, sys, unicodedata, warnings
warnings.filterwarnings("ignore")
import numpy as np, soundfile as sf, librosa, torch

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-zñ0-9 ]", " ", s).split()


def parecido(a, b):
    return difflib.SequenceMatcher(None, norm(a), norm(b)).ratio()


def ffmpeg(args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True)


def crear_referencia(cfg, carpeta):
    """La identidad de la voz: un clip de referencia sintético (no es la voz de ninguna persona)."""
    from kokoro import KPipeline
    p = KPipeline(lang_code="e")
    txt = ("Esta es una historia que me contaron hace muchos años. Nunca supe si era verdad. "
           "Pero desde aquella noche, cada vez que entro en un bosque, camino un poco más deprisa.")
    audio = np.concatenate([a.numpy() for _, _, a in p(txt, voice="em_alex", speed=0.88)])
    sf.write(os.path.join(carpeta, "ref.wav"), audio, 24000)


def procesar(entrada, salida, cfg, efecto=None):
    semis = cfg["semitonos"]
    pitch = 2 ** (semis / 12)
    if cfg.get("limpio"):  # cadena mínima: voz clara y nítida, sin cambiar el tono
        cadena = ([f"rubberband=tempo={cfg['velocidad']}"] if cfg["velocidad"] != 1 else []) + [
                  "highpass=f=75", "equalizer=f=220:t=q:w=1.2:g=1.5", "equalizer=f=4200:t=q:w=1.5:g=2.5",
                  "deesser=i=0.35", "acompressor=threshold=-18dB:ratio=2.5:attack=8:release=150:makeup=1.5"]
    else:
        cadena = [f"rubberband=pitch={pitch:.4f}:tempo={cfg['velocidad']}:formant=preserved",
                  "highpass=f=70", "equalizer=f=180:t=q:w=1:g=3", "equalizer=f=3500:t=q:w=1.5:g=2",
                  "acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=2"]
    if efecto == "lejano":
        cadena += ["highpass=f=350", "lowpass=f=3000", "aecho=0.8:0.7:120|260:0.35|0.25", "volume=0.85"]
    if efecto == "demonio":
        cadena = [f"rubberband=pitch={2 ** ((semis - 5) / 12):.4f}:tempo=0.85:formant=shifted",
                  "highpass=f=50", "equalizer=f=120:t=q:w=1:g=5",
                  "aecho=0.8:0.6:60|140:0.4|0.25", "acompressor=threshold=-22dB:ratio=4:makeup=3"]
    ffmpeg(["-i", entrada, "-af", ",".join(cadena), "-ar", str(SR), "-ac", "1", salida])


def recortar_silencios(y, umbral_db=-42):
    i = librosa.effects.trim(y, top_db=-umbral_db)[1]
    a, b = max(0, i[0] - int(0.03 * SR)), min(len(y), i[1] + int(0.08 * SR))
    return y[a:b]


def palabras_con_tiempos(wm, y, texto):
    """Alinea las palabras del guion con los tiempos que detecta Whisper."""
    guion = texto.split()
    segs, _ = wm.transcribe(librosa.resample(y, orig_sr=SR, target_sr=16000).astype(np.float32),
                            language="es", word_timestamps=True)
    det = [w for s in segs for w in s.words]
    dur = len(y) / SR
    if len(det) == len(guion):
        return [{"w": g, "s": round(d.start, 3), "e": round(d.end, 3)} for g, d in zip(guion, det)]
    # reparto proporcional a la longitud de cada palabra dentro del tramo con voz
    ini = det[0].start if det else 0.0
    fin = det[-1].end if det else dur
    pesos = np.array([len(g) + 2 for g in guion], float)
    cortes = ini + np.concatenate([[0], np.cumsum(pesos)]) / pesos.sum() * (fin - ini)
    return [{"w": g, "s": round(cortes[i], 3), "e": round(cortes[i + 1], 3)} for i, g in enumerate(guion)]


def main(proyecto):
    guion = json.load(open(os.path.join(proyecto, "guion.json")))
    carpeta_voz = os.path.join(RAIZ, "voces", guion["voz"])
    cfg = json.load(open(os.path.join(carpeta_voz, "config.json")))
    ref = os.path.join(carpeta_voz, cfg["referencia"])
    if not os.path.exists(ref):
        crear_referencia(cfg, carpeta_voz)
    build = os.path.join(proyecto, "build", "lineas")
    os.makedirs(build, exist_ok=True)

    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    from faster_whisper import WhisperModel
    tts = ChatterboxMultilingualTTS.from_pretrained(device="cpu")
    wm = WhisperModel("small", device="cpu", compute_type="int8")

    pista, tiempos, t = [], {"lineas": []}, 0.35
    pista.append(np.zeros(int(t * SR)))
    for ln in guion["lineas"]:
        crudo = os.path.join(build, f"{ln['id']:02d}_crudo.wav")
        final = os.path.join(build, f"{ln['id']:02d}.wav")
        if not os.path.exists(final):
            mejor = (-1, None)
            n_cand = cfg.get("candidatos", 1)
            buenos = 0
            for intento in range(4 + n_cand):
                semilla = cfg["semilla_base"] + ln["id"] * 10 + intento
                random.seed(semilla); np.random.seed(semilla); torch.manual_seed(semilla)
                w = tts.generate(ln["texto"], language_id="es", audio_prompt_path=ref,
                                 exaggeration=ln.get("emocion", 0.5), cfg_weight=cfg["cfg_weight"],
                                 temperature=cfg["temperatura"])
                y = w.squeeze(0).numpy()
                y16 = librosa.resample(y, orig_sr=tts.sr, target_sr=16000)
                segs, _ = wm.transcribe(y16, language="es"); segs = list(segs)
                p = parecido(" ".join(s.text for s in segs), ln["texto"])
                # puntuación: que se entienda (parecido + confianza) y que entone (variación de tono)
                f0 = librosa.pyin(y16, fmin=60, fmax=300, sr=16000)[0]; f0 = f0[~np.isnan(f0)]
                ent = float(np.std(12 * np.log2(f0 / np.median(f0)))) if len(f0) > 10 else 0
                conf = float(np.mean([s.avg_logprob for s in segs])) if segs else -2
                nota = p * 3 + conf + min(ent, 5) * .15 - (2 if p < .9 else 0)
                print(f"línea {ln['id']} intento {intento}: parecido {p:.2f} conf {conf:.2f} entonación {ent:.1f} → {nota:.2f}", flush=True)
                if nota > mejor[0]:
                    mejor = (nota, y)
                buenos += p >= .92
                if buenos >= n_cand:
                    break
            sf.write(crudo, mejor[1], tts.sr)
            procesar(crudo, final, cfg, ln.get("efecto"))
        y, _ = librosa.load(final, sr=SR)
        y = recortar_silencios(y)
        palabras = palabras_con_tiempos(wm, y, ln["texto"])
        # quita colas con respiraciones o artefactos tras la última palabra
        cola = {"demonio": .9, "lejano": .6}.get(ln.get("efecto"), .22)
        fin = min(len(y), int((palabras[-1]["e"] + cola) * SR))
        y = y[:fin].copy(); nf = int(.06 * SR); y[-nf:] *= np.linspace(1, 0, nf)
        for p in palabras:
            p["s"] = round(p["s"] + t, 3); p["e"] = round(p["e"] + t, 3)
        tiempos["lineas"].append({"id": ln["id"], "texto": ln["texto"], "s": round(t, 3),
                                  "e": round(t + len(y) / SR, 3), "efecto": ln.get("efecto"),
                                  "palabras": palabras})
        pista += [y, np.zeros(int(ln["pausa"] * SR))]
        t += len(y) / SR + ln["pausa"]
    voz = np.concatenate(pista)
    voz = voz / (np.abs(voz).max() + 1e-9) * 0.89
    sf.write(os.path.join(proyecto, "build", "voz.wav"), voz, SR)
    tiempos["duracion"] = round(len(voz) / SR, 3)
    json.dump(tiempos, open(os.path.join(proyecto, "build", "tiempos.json"), "w"), ensure_ascii=False, indent=1)
    print("duración total", tiempos["duracion"])


if __name__ == "__main__":
    main(sys.argv[1])
