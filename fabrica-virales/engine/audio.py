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


def norm(w):
    import unicodedata, re
    w = unicodedata.normalize("NFD", w.lower()); w = "".join(c for c in w if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-zñ0-9]", "", w)


def diseno_ascensor(T, N, dur):
    """Ambiente y efectos de la escena del ascensor. Devuelve (musica, sfx)."""
    t = np.arange(N) / SR
    L = {l["id"]: l for l in T["lineas"]}
    def P(i, w, n=0):
        ps = [p for p in L[i]["palabras"] if norm(p["w"]).startswith(w)]
        return (ps[n] if len(ps) > n else (ps[-1] if ps else L[i]["palabras"][-1]))
    K = dict(pulsa7=P(4, "septimo")["s"] - .1, baja=P(6, "baja")["s"], abre1=P(9, "abren")["s"] - .3,
             alguien=P(11, "alguien")["s"], c=[P(12, "una")["s"], P(12, "dos")["s"], P(12, "tres")["s"]],
             cierra=P(13, "cierran")["s"] - .2, sube=L[14]["s"], siete=P(15, "siete")["s"] - .15,
             abre2=P(15, "abren")["s"] - .3, delante=P(17, "delante")["s"] - .25, susto=P(18, "casa")["e"] + .05,
             loop=L[19]["s"] - .05)
    # zumbido de fluorescente y de la maquinaria
    zumbido = sum(np.sin(2 * np.pi * f * t) * a for f, a in ((100, .5), (200, .25), (300, .12), (50, .35))) * .05
    zumbido += hp(rng.standard_normal(N), 6000) * .004
    dron = lp(np.sin(2 * np.pi * 41.2 * t) + .6 * np.sin(2 * np.pi * 61.7 * t + np.sin(2 * np.pi * .1 * t)) + .4 * np.sin(2 * np.pi * 43.6 * t), 200)
    nivel = curva(N, [(0, .5), (L[3]["s"], .25), (K["baja"], .45), (L[8]["s"], .7), (K["abre1"], .8), (K["alguien"], 1.0),
                      (L[13]["e"], .9), (K["sube"], .4), (K["abre2"], .6), (L[16]["e"], 1.0), (K["delante"] - .35, 1.1),
                      (K["delante"] - .2, 0.02), (K["delante"] + .1, .9), (K["susto"] - .05, 1.3), (K["susto"], 0),
                      (K["loop"], 0), (K["loop"] + .2, .5), (dur, .5)])
    musica = zumbido * curva(N, [(0, 1), (K["susto"], 1), (K["susto"] + .01, 0), (K["loop"], 0), (K["loop"] + .1, 1), (dur, 1)]) + dron * .3 * nivel
    sfx = np.zeros(N)
    def motor(a, b, sube):
        n = int((b - a) * SR); x = np.arange(n) / SR; k = np.clip(x / .6, 0, 1) * np.clip((b - a - x) / .6, 0, 1)
        f = (90 if sube else 80) + 25 * k
        m = lp(rng.standard_normal(n), 180) * 2.5 + np.sin(2 * np.pi * np.cumsum(f) / SR) * .4 + np.sin(2 * np.pi * np.cumsum(f * 4.02) / SR) * .06
        poner(sfx, m * k, a, .5)
    motor(K["baja"] - .4, L[8]["e"], False); motor(K["sube"], K["siete"], True)
    def clic_beep(tp):
        n = int(.12 * SR); x = np.arange(n) / SR
        poner(sfx, hp(rng.standard_normal(int(.02 * SR)), 1500) * env(int(.02 * SR), .0005, .004), tp, .5)
        poner(sfx, np.sin(2 * np.pi * 1320 * x) * env(n, .002, .05), tp + .01, .18)
    clic_beep(K["pulsa7"] + .2)
    for c in K["c"]: clic_beep(c + .05)
    def puerta(tp, abre=True):
        n = int(1.9 * SR); x = np.arange(n) / SR; k = np.sin(np.pi * np.clip(x / 1.7, 0, 1))
        s_ = (bp(rng.standard_normal(n), 300, 2200) * .25 + np.sin(2 * np.pi * (220 + 60 * k) * x) * .05) * k
        poner(sfx, s_, tp, .55)
        m = int(.4 * SR); poner(sfx, lp(rng.standard_normal(m), 250) * env(m, .002, .06) * 2, tp + 1.65, .4)  # golpe final
    puerta(K["abre1"]); puerta(K["cierra"], False); puerta(K["abre2"])
    def ding(tp, f0=880, g=.35):
        n = int(2.5 * SR); x = np.arange(n) / SR
        poner(sfx, (np.sin(2 * np.pi * f0 * x) + .5 * np.sin(2 * np.pi * f0 * 1.5 * x) + .2 * np.sin(2 * np.pi * f0 * 2.76 * x)) * env(n, .002, .7), tp, g)
    ding(K["abre1"] - .5, 622, .3)   # llegada al sótano: ding grave y desafinado
    ding(K["siete"] + .1, 880, .3)   # llegada al séptimo
    # chisporroteo del fluorescente del fondo cuando las puertas están abiertas
    for k in range(int(dur * 9)):
        tt = k / 9
        abierto = tt < L[3]["s"] or K["abre1"] < tt < K["cierra"] + 1.5 or tt > K["abre2"]
        h = (np.sin(k * 127.1 + 311.7) * 43758.5453) % 1
        if abierto and h < .22:
            n = int(.11 * SR); poner(sfx, hp(rng.standard_normal(n), 2500) * env(n, .001, .02) * (rng.random(n) < .3), tt, .12)
    # latido
    for a, b in ((K["alguien"], L[13]["e"]), (L[16]["s"], K["susto"] - .1)):
        tl, bpm = a, 70
        while tl < b:
            for d, g in ((0, 1), (.16, .6)):
                n = int(.3 * SR); x = np.arange(n) / SR
                poner(sfx, np.sin(2 * np.pi * (52 - 20 * x) * x) * env(n, .003, .07) * g, tl + d, .5)
            bpm = min(120, bpm + 3); tl += 60 / bpm
    # golpe pequeño cuando aparece delante, y el susto final
    n = int(1.5 * SR); x = np.arange(n) / SR
    poner(sfx, reverb(np.sin(2 * np.pi * (70 * np.exp(-x * 3) + 30) * x) * env(n, .002, .4), 1.5, .3), K["delante"], .7)
    n = int(int(3.5 * SR)); x = np.arange(n) / SR
    boom = np.sin(2 * np.pi * (60 * np.exp(-x * 2) + 28) * x) * env(n, .002, .9) * 1.2
    chirrido = sum(np.sin(2 * np.pi * f * x + 3 * np.sin(2 * np.pi * 7 * x)) for f in (622, 659, 1244, 1318)) * env(n, .003, .45) * .18
    chirrido += hp(rng.standard_normal(n), 1500) * env(n, .001, .25) * .5
    poner(sfx, reverb(boom + chirrido, 2.8, .45), K["susto"], .95)
    m = int((K["susto"] - L[18]["s"] + .5) * SR); x = np.arange(m) / m
    poner(sfx, bp(rng.standard_normal(m), 900, 6000) * x ** 3 * .4, L[18]["s"] - .5, .5)  # subida antes del golpe
    return reverb(musica, 1.2, .15), sfx


def main(proyecto):
    build = os.path.join(proyecto, "build")
    escena = json.load(open(os.path.join(proyecto, "guion.json"))).get("escena", "main")
    if escena == "ascensor":
        T = json.load(open(os.path.join(build, "tiempos.json"))); voz, _ = sf.read(os.path.join(build, "voz.wav"))
        dur = T["duracion"] + .3; N = int(dur * SR)
        musica, sfx = diseno_ascensor(T, N, dur)
        return mezclar(build, voz, musica + sfx, N)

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
    return mezclar(build, voz, musica, N)


def mezclar(build, voz, musica, N):
    # --- mezcla con la locución (la música baja cuando se habla) ---
    v = np.zeros(N); v[:min(N, len(voz))] = voz[:N]
    act = np.convolve(np.abs(v) > .02, np.ones(int(.25 * SR)) / int(.25 * SR), mode="same")
    duck = 1 - .35 * np.clip(act * 3, 0, 1)
    v_rev = reverb(v, .8, .05)  # casi seca: voz clara y nítida
    izq = v_rev + musica * duck * .9
    der = v_rev + np.roll(musica * duck * .9, 180)
    mezcla = np.stack([izq, der], 1)
    mezcla /= np.abs(mezcla).max() * 1.12
    crudo = os.path.join(build, "mezcla_cruda.wav")
    sf.write(crudo, mezcla.astype(np.float32), SR)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", crudo, "-af", "loudnorm=I=-14:TP=-1.2:LRA=11",
                    "-ar", str(SR), os.path.join(build, "mezcla.wav")], check=True)
    print("mezcla lista", round(N / SR, 2), "s")


if __name__ == "__main__":
    main(sys.argv[1])
