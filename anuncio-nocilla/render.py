import math, random, subprocess, sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS, DUR = 1280, 720, 25, 20
N = FPS * DUR
OUT = sys.argv[1]
B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
def F(s): return ImageFont.truetype(B, s)
random.seed(3)

def ease(t): t = max(0, min(1, t)); return t * t * (3 - 2 * t)
def pop(t):  # overshoot pop-in 0..1
    t = max(0, min(1, t)); return 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2 if t < 1 else 1

def text_c(d, xy, s, size, fill, stroke=0, sc=(0, 0, 0)):
    f = F(max(1, int(size)))
    d.text(xy, s, font=f, fill=fill, anchor="mm", stroke_width=stroke, stroke_fill=sc)

def star(d, cx, cy, r, fill, rot=0):
    pts = []
    for i in range(10):
        a = rot + i * math.pi / 5 - math.pi / 2
        rr = r if i % 2 == 0 else r * 0.45
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=fill)

def jar(d, cx, cy, s=1.0):
    w, h = 150 * s, 190 * s
    d.rounded_rectangle([cx - w/2, cy - h/2, cx + w/2, cy + h/2], 28*s, fill=(92, 52, 30), outline=(60, 32, 18), width=int(4*s))
    d.rounded_rectangle([cx - w/2 - 6*s, cy - h/2 - 40*s, cx + w/2 + 6*s, cy - h/2 + 4*s], 12*s, fill=(250, 250, 250), outline=(200, 200, 200), width=int(3*s))
    d.rounded_rectangle([cx - w/2 + 10*s, cy - 45*s, cx + w/2 - 10*s, cy + 40*s], 14*s, fill=(255, 214, 0))
    text_c(d, (cx, cy - 12*s), "Nocilla", 30*s, (200, 20, 30))
    text_c(d, (cx, cy + 20*s), "× Disney", 18*s, (30, 60, 160))

def kid(d, cx, cy, eyes_big=0.0, mouth_open=0.0):
    # backpack
    d.rounded_rectangle([cx - 115, cy + 40, cx - 60, cy + 170], 18, fill=(230, 60, 60))
    # body
    d.rounded_rectangle([cx - 80, cy + 60, cx + 80, cy + 240], 40, fill=(40, 120, 220))
    # head
    d.ellipse([cx - 75, cy - 90, cx + 75, cy + 70], fill=(255, 214, 180))
    d.pieslice([cx - 80, cy - 100, cx + 80, cy + 20], 180, 360, fill=(110, 60, 25))
    er = 9 + 9 * eyes_big
    for ex in (-28, 28):
        d.ellipse([cx + ex - er, cy - 15 - er, cx + ex + er, cy - 15 + er], fill=(255, 255, 255) if eyes_big > 0.2 else (40, 30, 30))
        if eyes_big > 0.2:
            d.ellipse([cx + ex - 6, cy - 21, cx + ex + 6, cy - 9], fill=(40, 30, 30))
    d.ellipse([cx - 55, cy + 5, cx - 35, cy + 20], fill=(255, 170, 160))
    d.ellipse([cx + 35, cy + 5, cx + 55, cy + 20], fill=(255, 170, 160))
    mo = 6 + 22 * mouth_open
    d.pieslice([cx - 25, cy + 15 - mo/2, cx + 25, cy + 35 + mo/2], 0, 180, fill=(150, 30, 40))

def bread(d, cx, cy, letters, bite=0.0):
    d.rounded_rectangle([cx - 110, cy - 80, cx + 110, cy + 80], 30, fill=(205, 150, 80))
    d.rounded_rectangle([cx - 96, cy - 66, cx + 96, cy + 66], 24, fill=(250, 232, 190))
    if letters:
        d.rounded_rectangle([cx - 85, cy - 55, cx + 85, cy + 55], 20, fill=(110, 62, 32))
        text_c(d, (cx, cy), letters, 52, (245, 220, 170))
    if bite > 0:
        r = 50 * bite
        for k in range(3):
            d.ellipse([cx + 110 - r + (k-1)*10, cy - 80 + k*35 - r, cx + 110 + r + (k-1)*10, cy - 80 + k*35 + r], fill=(160, 100, 60))

def kitchen(img, d):
    for y in range(H):
        c = int(255 - y * 0.06)
        d.line([(0, y), (W, y)], fill=(c, int(c * 0.86), int(c * 0.66)))
    d.rectangle([880, 60, 1180, 300], fill=(180, 225, 255), outline=(255, 255, 255), width=12)
    d.line([(1030, 60), (1030, 300)], fill=(255, 255, 255), width=8)
    d.ellipse([1080, 90, 1150, 160], fill=(255, 230, 120))
    d.rectangle([0, 520, W, H], fill=(160, 100, 60))
    d.rectangle([0, 520, W, 540], fill=(120, 70, 40))

def classroom(img, d):
    for y in range(H):
        d.line([(0, y), (W, y)], fill=(255, int(240 - y*0.05), int(200 - y*0.08)))
    d.rectangle([140, 60, 1140, 340], fill=(40, 90, 60), outline=(150, 100, 50), width=14)
    d.rectangle([0, 560, W, H], fill=(190, 140, 90))

CHARS = [  # name, colour, emblem  (placeholders: overlay official art in editing)
    ("MICKEY", (220, 30, 40), "star"),
    ("MINNIE", (240, 90, 160), "heart"),
    ("DONALD", (40, 110, 220), "anchor"),
    ("STITCH", (60, 130, 230), "bolt"),
    ("ELSA", (120, 200, 250), "flake"),
]

def emblem(d, kind, cx, cy, r, col):
    if kind == "star": star(d, cx, cy, r, col)
    elif kind == "heart":
        d.ellipse([cx - r, cy - r*0.8, cx, cy + r*0.2], fill=col); d.ellipse([cx, cy - r*0.8, cx + r, cy + r*0.2], fill=col)
        d.polygon([(cx - r*0.97, cy - r*0.15), (cx + r*0.97, cy - r*0.15), (cx, cy + r)], fill=col)
    elif kind == "anchor":
        d.line([(cx, cy - r), (cx, cy + r*0.8)], fill=col, width=int(r*0.25))
        d.ellipse([cx - r*0.3, cy - r*1.2, cx + r*0.3, cy - r*0.6], outline=col, width=int(r*0.18))
        d.arc([cx - r*0.9, cy - r*0.2, cx + r*0.9, cy + r], 0, 180, fill=col, width=int(r*0.22))
        d.line([(cx - r*0.6, cy - r*0.3), (cx + r*0.6, cy - r*0.3)], fill=col, width=int(r*0.2))
    elif kind == "bolt":
        d.polygon([(cx + r*0.2, cy - r), (cx - r*0.6, cy + r*0.15), (cx - r*0.05, cy + r*0.15), (cx - r*0.3, cy + r), (cx + r*0.6, cy - r*0.2), (cx + r*0.05, cy - r*0.2)], fill=col)
    elif kind == "flake":
        for k in range(6):
            a = k * math.pi / 3
            d.line([(cx, cy), (cx + r*math.cos(a), cy + r*math.sin(a))], fill=col, width=int(r*0.16))
        d.ellipse([cx - r*0.2, cy - r*0.2, cx + r*0.2, cy + r*0.2], fill=col)

def badge(d, idx, cx, cy, s, rot=0.0):
    if s <= 0.02: return
    name, col, kind = CHARS[idx]
    r = 78 * s
    d.ellipse([cx - r - 6*s, cy - r - 6*s, cx + r + 6*s, cy + r + 6*s], fill=(255, 255, 255))
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col)
    emblem(d, kind, cx, cy - 10*s, 34*s, (255, 255, 255))
    text_c(d, (cx, cy + r + 24*s), name, 24*s, (255, 255, 255), stroke=int(4*s), sc=(30, 30, 60))

def bubble(d, x, y, s, alpha_t):
    if alpha_t <= 0: return
    f = F(30); w = d.textlength(s, font=f) + 40
    sc = pop(alpha_t)
    w2 = w * sc; h2 = 60 * sc
    d.rounded_rectangle([x - w2/2, y - h2/2, x + w2/2, y + h2/2], 26, fill=(255, 255, 255), outline=(30, 30, 30), width=3)
    if sc > 0.7: text_c(d, (x, y), s, 30 * sc, (30, 30, 30))

sparks = [(random.uniform(0, 2*math.pi), random.uniform(150, 700), random.uniform(8, 22)) for _ in range(70)]
snow = [(random.uniform(0, W), random.uniform(-H, 0), random.uniform(3, 8)) for _ in range(120)]

def frame(i):
    t = i / FPS
    img = Image.new("RGB", (W, H)); d = ImageDraw.Draw(img)
    if t < 10:
        kitchen(img, d)
        eyes = ease((t - 7.6) / 0.4)
        mouth = 0
        for st in (0.4, 2.9, 4.4):
            if st < t < st + 0.6: mouth = math.sin((t - st) / 0.6 * math.pi)
        if 8.0 < t < 9.6: mouth = 1
        kid(d, 360, 260, eyes, mouth)
        jar(d, 760, 420, 0.95)
        letters = "A" if t >= 0.4 else ""
        if t >= 2.9: letters = "A B"
        if t >= 4.4: letters = "A B C"
        bite = ease((t - 6.6) / 0.5)
        if t < 6.6 or True: bread(d, 560, 590, letters, bite)
        # big letters on screen
        for st, L in ((0.4, "A"), (2.9, "B"), (4.4, "C")):
            if st <= t < st + 2.2:
                k = pop((t - st) / 0.35)
                text_c(d, (1030, 450), L, 260 * k, (255, 210, 0), stroke=10, sc=(120, 60, 20))
        if t >= 7.8:  # golden burst
            k = ease((t - 7.8) / 1.2)
            for a, dist, r in sparks:
                rr = dist * k
                star(d, 760 + rr*math.cos(a), 300 + rr*math.sin(a), r * (1.2 - 0.5*k), (255, 215, 60), rot=t*3)
            k2 = pop((t - 8.0) / 0.4)
            text_c(d, (640, 130), "¡DISNEYYYY!", 120 * k2, (255, 255, 255), stroke=10, sc=(200, 30, 50))
        if t > 9.5:  # white flash out
            a = ease((t - 9.5) / 0.5)
            img = Image.blend(img, Image.new("RGB", (W, H), (255, 250, 230)), a)
        return img
    # ---- PART 2 ----
    t2 = t - 10
    classroom(img, d)
    if t2 < 6:
        text_c(d, (640, 200), "A, B, C...", 110, (240, 240, 240))
        bubble(d, 330, 420, "¡Todos a clase!", (t2 - 0.6) / 0.3 if t2 < 3 else 0)
        badge(d, 0, 330, 520, pop((t2 - 0.1) / 0.4))   # Mickey at board
        badge(d, 1, 560, 520, pop((t2 - 0.7) / 0.4))   # Minnie
        badge(d, 2, 790, 520, pop((t2 - 1.3) / 0.4))   # Donald
        bubble(d, 790, 410, "¡Mi bocadillo!", (t2 - 3.0) / 0.3 if t2 < 4.6 else 0)
        sx = 1000 if t2 < 2 else 1000
        badge(d, 3, 1020, 520, pop((t2 - 1.9) / 0.4))  # Stitch
        # sandwich: Minnie -> Donald -> stolen by Stitch
        if t2 > 1.0:
            p = ease((t2 - 1.0) / 0.8); q = ease((t2 - 3.2) / 0.6)
            x = 560 + 230 * p + 230 * q; y = 690 - 40 * math.sin(p * math.pi) - 60 * math.sin(q * math.pi)
            d.rounded_rectangle([x - 40, y - 22, x + 40, y + 22], 10, fill=(205, 150, 80))
            d.rectangle([x - 36, y - 6, x + 36, y + 6], fill=(110, 62, 32))
        if t2 > 3.6 and t2 < 6:
            bubble(d, 1020, 410, "¡Ja, ja!", (t2 - 3.8) / 0.3 if t2 < 5 else 0)
        badge(d, 4, 1180, 200, pop((t2 - 4.4) / 0.4))  # Elsa
        if t2 > 4.6:  # freeze magic
            k = ease((t2 - 4.6) / 0.6)
            ov = Image.new("RGB", (W, H), (170, 220, 255))
            img = Image.blend(img, ov, 0.35 * k); d = ImageDraw.Draw(img)
            for x, y0, r in snow:
                y = (y0 + (t2 - 4.6) * 300) % H
                emblem(d, "flake", x, y, r * 1.6, (255, 255, 255))
        if t2 > 5.6:
            a = ease((t2 - 5.6) / 0.4)
            img = Image.blend(img, Image.new("RGB", (W, H), (255, 255, 255)), a)
        return img
    # packshot 16-20s
    t3 = t2 - 6
    for y in range(H):
        d.line([(0, y), (W, y)], fill=(int(20 + y*0.05), int(30 + y*0.08), int(110 + y*0.1)))
    for k in range(40):
        a = k * 2.4 + t3 * 0.3; r = 120 + (k * 37) % 520
        star(d, 640 + r*math.cos(a), 330 + r*math.sin(a)*0.6, 4 + k % 5, (255, 225, 120))
    jar(d, 640, 330, 1.25 * pop(t3 / 0.5))
    pos = [(250, 220), (1030, 220), (190, 470), (1090, 470), (640, 70)]
    for k, (x, y) in enumerate(pos):
        badge(d, k, x, y + 6*math.sin(t3*5 + k), 0.8 * pop((t3 - 0.2 - 0.12*k) / 0.4))
    if t3 > 0.3:
        text_c(d, (640, 560), "Nocilla. Vuelve al cole con magia.", 40 * pop((t3 - 0.3) / 0.4), (255, 255, 255), stroke=3, sc=(20, 20, 60))
    if t3 > 2.2:
        text_c(d, (640, 630), "A, B, C, DISNEYYYY!", 62 * pop((t3 - 2.2) / 0.4), (255, 214, 0), stroke=6, sc=(200, 20, 40))
    text_c(d, (640, 695), "Edición limitada Nocilla × Disney · Vuelta al cole 2026", 20, (220, 220, 255))
    return img

p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", OUT], stdin=subprocess.PIPE)
for i in range(N):
    p.stdin.write(frame(i).tobytes())
p.stdin.close(); p.wait()
print("frames", N)
