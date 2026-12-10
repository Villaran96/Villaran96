"""Diseño de sonido sintetizado (sin derechos de autor) + mezcla con la locución.

Uso:  python engine/audio.py proyectos/misterio-001
Salida: build/mezcla.wav (estéreo 48 kHz, normalizada a -14 LUFS para redes)
"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
rng = np.random.default_rng(1312)


def bp(x, lo, hi, o=2):
    return sosfilt(butter(o, [lo, hi], btype="band", fs=SR, output="sos"), x)


def lp(x, f, o=2):
    return sosfilt(butter(o, f, btype="low", fs=SR, output="sos"), x)


def hp(x, f, o=2):
    return sosfilt(butter(o, f, btype="high", fs=SR, output="sos"), x)


def env(n, a, r):
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    return e * np.exp(-np.arange(n) / (r * SR))


def reverb(x, seg=2.2, mezcla=.3):
    n = int(seg * SR); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / (seg * SR / 6))
    ir = lp(ir, 5000); ir /= np.abs(ir).sum() ** .5 * 8
    return x + mezcla * fftconvolve(x, ir)[:len(x)]


def poner(pista, sonido, t, g=1.0):
    i = int(t * SR)
    if i >= len(pista): return
    n = min(len(sonido), len(pista) - i); pista[i:i + n] += sonido[:n] * g


def curva(N, puntos):
    """Envolvente por tramos [(t, valor), ...]."""
    ts = np.arange(N) / SR; tp, vp = zip(*puntos)
    return np.interp(ts, tp, vp)


def main(proyecto):
    build = os.path.join(proyecto, "build")
    T = json.load(open(os.path.join(build, "tiempos.json")))
    voz, _ = sf.read(os.path.join(build, "voz.wav"))
    dur = T["duracion"] + .3
    N = int(dur * SR); t = np.arange(N) / SR
    L = {l["id"]: l for l in T["lineas"]}
    pal = lambda i, w: next((p for p in L[i]["palabras"] if p["w"].lower().startswith(w)), L[i]["palabras"][-1])
    tPara = L[7]["s"] + .35; tApaga = pal(13, "linterna")["e"] - .05; tSusto = pal(18, "esperando")["e"] + .05; tLoop = L[19]["s"] - .05

    # --- ambiente: dron grave + viento ---
    dron = (np.sin(2 * np.pi * 49 * t + 2 * np.sin(2 * np.pi * .07 * t)) * .5 + np.sin(2 * np.pi * 73.6 * t) * .3
            + np.sin(2 * np.pi * 98.3 * t + np.sin(2 * np.pi * .11 * t)) * .15)
    dron = lp(dron, 300) * (0.7 + .3 * np.sin(2 * np.pi * .13 * t))
    viento = bp(rng.standard_normal(N), 250, 900) * (0.5 + .5 * np.sin(2 * np.pi * .05 * t + 1)) * .5
    viento += bp(rng.standard_normal(N), 1500, 4000) * .06 * (0.5 + .5 * np.sin(2 * np.pi * .09 * t))
    nivel = curva(N, [(0, .55), (L[7]["s"], .6), (L[9]["s"], .85), (L[12]["e"], 1.0), (L[15]["s"] - .1, 1.0),
                      (L[15]["s"] + .25, .08), (L[16]["s"], .3), (tSusto - .05, 1.3), (tSusto, 0), (tLoop, 0),
                      (tLoop + .3, .55), (dur, .55)])
    ambiente = (dron * .32 + viento * .5) * nivel

    sfx = np.zeros(N)
    # --- pasos sobre hojas ---
    paso = .587
    tp = .35
    while tp < tPara:
        n = int(.16 * SR); ruido = rng.standard_normal(n)
        golpe = bp(ruido, 300, 3500) * env(n, .004, .035) * (.8 + .4 * rng.random()) + lp(ruido, 200) * env(n, .002, .02) * 1.2
        poner(sfx, golpe, tp + rng.uniform(-.015, .015), .16)
        tp += paso
    for k in range(3):  # paso hacia la voz
        n = int(.16 * SR); ruido = rng.standard_normal(n)
        poner(sfx, bp(ruido, 300, 3500) * env(n, .004, .035), L[10]["s"] + .25 + k * .5, .17)
    for tt in np.arange(tLoop + .4, dur, paso):
        n = int(.16 * SR); poner(sfx, bp(rng.standard_normal(n), 300, 3500) * env(n, .004, .035), tt, .16)
    # --- clics de linterna ---
    def clic():
        n = int(.05 * SR); return hp(rng.standard_normal(n), 2000) * env(n, .0005, .004) + np.sin(2 * np.pi * 1800 * np.arange(n) / SR) * env(n, .0005, .006) * .5
    poner(sfx, clic(), .05, .35); poner(sfx, clic(), tApaga, .5); poner(sfx, clic(), tLoop + .02, .3)
    # --- latido que se acelera ---
    tl, bpm = L[11]["s"], 62
    while tl < tSusto - .1:
        for d, g in ((0, 1), (.16, .6)):
            n = int(.3 * SR); x = np.arange(n) / SR
            poner(sfx, np.sin(2 * np.pi * (52 - 20 * x) * x) * env(n, .003, .07) * g, tl + d, .55)
        bpm = min(118, bpm + 3.2); tl += 60 / bpm
    # --- respiración detrás de la oreja ---
    for k, tr in enumerate([L[16]["s"] + 1.2, L[16]["e"] + .1, L[17]["s"] + 1.6]):
        n = int(1.0 * SR); x = np.arange(n) / SR
        poner(sfx, bp(rng.standard_normal(n), 500, 2500) * np.sin(np.pi * x / 1.0) ** 2 * .9, tr, .22)
    # --- subida de tensión y golpe del susto ---
    n = int((tSusto - L[17]["s"]) * SR); x = np.arange(n) / n
    subida = bp(rng.standard_normal(n), 800, 6000) * x ** 3 * .5 + np.sin(2 * np.pi * (200 + 900 * x ** 2) * np.arange(n) / SR) * x ** 4 * .12
    poner(sfx, subida, L[17]["s"], .6)
    n = int(3.5 * SR); x = np.arange(n) / SR
    boom = np.sin(2 * np.pi * (60 * np.exp(-x * 2) + 28) * x) * env(n, .002, .9) * 1.2
    chirrido = sum(np.sin(2 * np.pi * f * x + 3 * np.sin(2 * np.pi * 7 * x)) for f in (622, 659, 1244, 1318)) * env(n, .003, .45) * .18
    chirrido += hp(rng.standard_normal(n), 1500) * env(n, .001, .25) * .5
    poner(sfx, reverb(boom + chirrido, 2.8, .45), tSusto, .95)

    musica = reverb(ambiente, 2.0, .2) + sfx
    # --- mezcla con la locución (la música baja cuando se habla) ---
    v = np.zeros(N); v[:min(N, len(voz))] = voz[:N]
    act = np.convolve(np.abs(v) > .02, np.ones(int(.25 * SR)) / int(.25 * SR), mode="same")
    duck = 1 - .35 * np.clip(act * 3, 0, 1)
    v_rev = reverb(v, 1.4, .12)
    izq = v_rev + musica * duck * .9 + np.roll(viento * nivel, 300) * .04
    der = v_rev + np.roll(musica * duck * .9, 180)
    mezcla = np.stack([izq, der], 1)
    mezcla /= np.abs(mezcla).max() * 1.12
    crudo = os.path.join(build, "mezcla_cruda.wav")
    sf.write(crudo, mezcla.astype(np.float32), SR)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", crudo, "-af", "loudnorm=I=-14:TP=-1.2:LRA=11",
                    "-ar", str(SR), os.path.join(build, "mezcla.wav")], check=True)
    print("mezcla lista", round(dur, 2), "s")


if __name__ == "__main__":
    main(sys.argv[1])
