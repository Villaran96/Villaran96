import numpy as np, subprocess, shutil, wave, os, sys
SR = 44100; DUR = 20
out = np.zeros(SR * DUR)
def note(f, start, length, amp=0.18):
    n = int(length * SR); t = np.arange(n) / SR
    env = np.exp(-t * 4) * np.minimum(1, t * 200)
    s = (np.sin(2*np.pi*f*t) + 0.4*np.sin(4*np.pi*f*t) + 0.15*np.sin(6*np.pi*f*t)) * env * amp
    i = int(start * SR); out[i:i+n] += s[:len(out)-i]
def hz(m): return 440 * 2 ** ((m - 69) / 12)
# cheerful melody, 120 bpm (0.5 s per beat)
mel = [72,76,79,76, 74,77,81,77, 72,76,79,84, 83,79,76,74]
bass = [48,53,48,55]
for bar in range(10):
    for k in range(4):
        tt = bar*2 + k*0.5
        if tt >= 19.5: break
        note(hz(mel[(bar*4+k) % 16]), tt, 0.5, 0.12)
        if k == 0: note(hz(bass[bar % 4]), tt, 1.9, 0.14)
# sparkle glissandos (magic burst, Elsa freeze, packshot)
for s0 in (7.8, 14.6, 16.0):
    for j in range(14): note(hz(84 + j*2 % 24), s0 + j*0.04, 0.4, 0.07)
# final chord
for m in (60, 64, 67, 72): note(hz(m), 18.2, 1.8, 0.1)
# voices
lines = [(0.4, "A", 85), (2.9, "be", 85), (4.4, "ce", 85), (8.0, "¡Disneeeeey!", 85),
         (10.6, "¡Todos a clase!", 50), (13.0, "¡Mi bocadillo!", 30), (13.8, "¡ja, ja, ja!", 70),
         (16.3, "Nocilla. Vuelve al cole con magia.", 40), (18.3, "¡A, be, ce, Disneeey!", 85)]
tts = shutil.which("espeak-ng")
if tts:
    for st, txt, pitch in lines:
        subprocess.run([tts, "-v", "es", "-p", str(pitch), "-s", "165", "-w", "v.wav", txt], check=True)
        with wave.open("v.wav") as w:
            sr = w.getframerate(); v = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768
        v = np.interp(np.arange(0, len(v), sr / SR), np.arange(len(v)), v) * 0.9
        i = int(st * SR); out[i:i+len(v)] += v[:len(out)-i]
        print("voz:", txt)
out = out / max(1, np.abs(out).max() / 0.95)
fade = int(0.3 * SR); out[-fade:] *= np.linspace(1, 0, fade)
with wave.open("audio.wav", "w") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out * 32767).astype(np.int16).tobytes())
