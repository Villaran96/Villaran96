"""Coche del prototipo: todoterreno corto de caja abierta, con piezas intercambiables.

Uso (Blender 5.3 como modulo de Python, sin interfaz):
    python coche.py    genera export/coche.fbx, coche.json, paletas y export/web/coche.glb

Se modela con los ejes y la escala de motor.py, en centimetros reales:
    -X = delante   +X = detras   -Y = izquierda del coche (admision del motor)   +Z = arriba
Origen: en el suelo, a mitad de camino entre los dos ejes, con neumaticos y suspension de serie.
Dos salidas:
    Roblox (FBX, clave "roblox" del JSON): studs, 1 stud = 10 cm, ejes (x, z, -y), igual que el motor.
    Web (GLB, clave "piezas"): metros, Y arriba, el coche mira hacia +Z y su izquierda es +X.
"""
import json
import math
import os
import sys

import bpy  # antes que bmesh y mathutils
import bmesh
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import motor as M  # noqa: E402
from motor import ESCALA, X, Y, Z, Pz, arco, codos, engranaje, rbx, tris  # noqa: E402

EXPORT = M.EXPORT
WEB = os.path.join(EXPORT, "web")

# ------------------------------------------------------------------ paleta
# La del motor mas los colores propios del coche, en una rejilla de 8 x 8.
M.PALETA.update({
    "pintura":  ("FFFFFF", 0.0, 0.35),   # blanco: el color lo pone el material o MeshPart.Color
    "cristal":  ("FFFFFF", 0.0, 0.08),   # igual: material o MeshPart propios
    "brillo":   ("4A6A7D", 0.0, 0.10),   # reflejo pintado sobre el cristal
    "faro":     ("FFF3CF", 0.0, 0.20),
    "piloto":   ("D9281C", 0.0, 0.25),
    "madera":   ("7A6A58", 0.0, 0.75),   # suelo de la caja
})
M.INDICE.update({n: i for i, n in enumerate(M.PALETA)})
M.CELDAS = 8
APARTE = {"pintura": ("2FA590", 0.35), "cristal": ("182834", 0.08)}   # material propio: color, rugosidad


def _imagen_paleta(canal, lado=64):
    im = bpy.data.images.get("paleta_" + canal)
    if im:
        return im
    im = bpy.data.images.new("paleta_" + canal, lado, lado)
    im.colorspace_settings.name = "sRGB" if canal == "color" else "Non-Color"
    vals, paso, px = list(M.PALETA.values()), lado // M.CELDAS, []
    for j in range(lado):
        for i in range(lado):
            c, me, ru = vals[min((j // paso) * M.CELDAS + i // paso, len(vals) - 1)]
            px += {"color": M.srgb(c), "metal": [me] * 3, "rugosidad": [ru] * 3}[canal] + [1.0]
    im.pixels = px
    return im


M.imagen_paleta = _imagen_paleta

# ------------------------------------------------------------------ medidas (cm)
EJE_X = 125.0                                   # batalla 250
RADIO = {"serie": 35.0, "a": 38.0, "b": 34.0}   # radio de rueda
ALTURA = {"serie": 0.0, "a": 6.0, "b": -4.0}    # lo que la suspension sube o baja la carroceria
Y_RUEDA = 78.0                                  # centro de la rueda
Z_EJE = RADIO["serie"]
MOTOR = Vector((-115.0, 0.0, 62.0))             # origen del motor (eje del ciguenal) dentro del coche
Z_CINTURA = 100.0
R_ARCO = 47.0
BISAGRA = Vector((-61.0, 0.0, 99.0))            # capo
ANCLA_ALERON = Vector((184.0, 0.0, 101.0))
PIVOTE = {"serie": Vector((186.0, 0.0, 110.0)), "a": Vector((186.0, 0.0, 176.0))}
VAR = {"serie": ("acero", "acero_osc"), "a": ("azul", "azul_osc"), "b": ("amarillo", "amar_osc")}


# ------------------------------------------------------------------ utilidades
def lado(b, pts, y0, y1, mat, bisel=0.0, tapas=None):
    """Extruye a lo largo de Y un contorno [(x, z), ...]."""
    t = Pz().prisma([(-x, z) for x, z in pts], y0, y1, mat, bisel, tapas)
    return b.sumar(t, Matrix.Rotation(math.radians(90), 4, "Z"))


def planta(b, pts, z0, z1, mat, bisel=0.0):
    """Extruye en vertical un contorno [(x, y), ...]."""
    t = Pz().prisma([(y, -x) for x, y in pts], z0, z1, mat, bisel)
    return b.sumar(t, Matrix(((0, 0, -1, 0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1))))


def rejilla(b, xs, ys, zf, grosor, mat, omitir=(), mat_bajo=None):
    """Chapa curva sobre una cuadricula. zf(x, y) da la altura; `omitir` deja huecos."""
    v = {}

    def pt(i, j, k):
        if (i, j, k) not in v:
            z = zf(xs[i], ys[j])
            v[i, j, k] = b.bm.verts.new((xs[i], ys[j], z - k * grosor))
        return v[i, j, k]

    celdas = {(i, j) for i in range(len(xs) - 1) for j in range(len(ys) - 1)} - set(omitir)
    fs = []
    for i, j in celdas:
        for k in (0, 1):
            fs.append(b._cara([pt(i, j, k), pt(i + 1, j, k), pt(i + 1, j + 1, k), pt(i, j + 1, k)],
                              mat if k == 0 else (mat_bajo or mat)))
        for (di, dj), (p, q) in (((-1, 0), ((i, j), (i, j + 1))), ((1, 0), ((i + 1, j), (i + 1, j + 1))),
                                 ((0, -1), ((i, j), (i + 1, j))), ((0, 1), ((i, j + 1), (i + 1, j + 1)))):
            if (i + di, j + dj) not in celdas:
                fs.append(b._cara([pt(*p, 0), pt(*q, 0), pt(*q, 1), pt(*p, 1)], mat))
    b._cerrar(fs)
    return b


def ventana(b, q, borde, hondo, mat, brillo=None):
    """Cuadrilatero con marco y cristal hundido. `q`: 4 puntos (dos abajo, dos arriba)."""
    q = [Vector(p) for p in q]
    n = (q[1] - q[0]).cross(q[3] - q[0]).normalized()
    if n.dot(sum(q, Vector()) / 4 - Vector((10, 0, 125))) < 0:   # hacia fuera del habitaculo
        q = [q[1], q[0], q[3], q[2]]
        n = -n
    dentro = []
    for i in range(4):
        u, w = (q[(i + 1) % 4] - q[i]).normalized(), (q[i - 1] - q[i]).normalized()
        dentro.append(q[i] + (u + w) * (borde / u.cross(w).length))
    fondo = [p - n * hondo for p in dentro]
    a, m, f = ([b.bm.verts.new(p) for p in l] for l in (q, dentro, fondo))
    for i in range(4):
        k = (i + 1) % 4
        b._cara([a[i], a[k], m[k], m[i]], mat)
        b._cara([m[i], m[k], f[k], f[i]], "negro")
    b._cara(f, "cristal")
    for s0, s1 in brillo or ():   # franjas inclinadas, un pelo por encima del cristal
        tira = [fondo[0].lerp(fondo[1], s0), fondo[0].lerp(fondo[1], s1),
                fondo[3].lerp(fondo[2], s1 + 0.14), fondo[3].lerp(fondo[2], s0 + 0.14)]
        b._cara([b.bm.verts.new(p + n * 0.2) for p in tira], "brillo")
    return b


def arco_rueda(cx, r, n=5, z=Z_EJE, z_corte=38.0):
    """Medio poligono del paso de rueda, de delante hacia atras."""
    a0 = math.degrees(math.asin((z_corte - z) / r))
    return arco(cx, z, r, 180 - a0, a0, n)


# ------------------------------------------------------------------ carroceria
def z_linea(x):
    """Linea superior de las aletas: sube suavemente del morro a la puerta."""
    return 95.0 + 5.0 * min(1.0, max(0.0, (x + 186) / 126))


def afinar(p):
    """Planta algo mas estrecha en las puntas y costados inclinados por arriba."""
    k = max(0.0, (-140 - p.x) / 50) * 7 + max(0.0, (p.x - 150) / 45) * 4
    k += (p.z - 44) / 56 * 3                      # lineal: el costado queda plano
    s = 1 if p.y > 0 else -1
    return Vector((p.x, p.y - s * k * min(1.0, abs(p.y) / 86), p.z))


def carroceria(v=None):
    b = Pz()
    # costados con pasos de rueda poligonales
    perfil = [(-188, 56), (-190, 78), (-184, 93), (-150, z_linea(-150)), (-60, Z_CINTURA), (186, Z_CINTURA), (191, 95), (189, 56)]
    tras, dela = (list(reversed(arco_rueda(s * EJE_X, R_ARCO, z_corte=44))) for s in (1, -1))
    contorno = perfil + [(tras[0][0], 56)] + tras + dela + [(dela[-1][0], 56)]
    for s in (-1, 1):
        t = Pz()
        lado(t, contorno, min(s * 62, s * 86), max(s * 62, s * 86), "pintura", 2.6)
        for p in t.bm.verts:
            p.co = afinar(p.co)
        b.sumar(t)
        # aletines, estribo y bajera en grafito
        for cx in (-EJE_X, EJE_X):
            f, g = arco_rueda(cx, R_ARCO - 0.6, z_corte=40), arco_rueda(cx, R_ARCO + 7.5, z_corte=40)
            lado(b, f + list(reversed(g)), min(s * 78, s * 92), max(s * 78, s * 92), "grafito", 1.4)
        b.entre((-72, s * 64, 36), (72, s * 88.5, 45), "grafito", 1.6)
        # puerta: juntas y tirador
        t = Pz()
        for x in (-52, 40):
            t.entre((x - 0.5, s * 84, 47), (x + 0.5, s * 86.25, 97), "negro", 0)
        t.entre((-52, s * 84, 46.5), (40, s * 86.25, 47.5), "negro", 0)
        for p in t.bm.verts:
            p.co = afinar(p.co)
        b.sumar(t)
        b.entre((20, s * 82, 84), (34, s * 86.8, 87.5), "grafito", 0.7)
        # retrovisor
        b.entre((-47, s * 78, 103), (-43, s * 93, 106), "grafito", 0)
        b.entre((-50, s * 88, 104), (-42, s * 103, 118), "grafito", 1.8)
    # celula central y caja
    b.entre((-62, -62.5, 44), (66, 62.5, 99), "grafito", 0)
    b.entre((66, -62.5, 66), (186, 62.5, 70), "madera", 0)
    for y in (-42, -21, 0, 21, 42):
        b.entre((67, y - 2, 70), (184, y + 2, 71.4), "acero_osc", 0)
    b.entre((180, -80, 52), (189.5, 80, 98.5), "pintura", 2)                       # porton
    b.entre((189, -46, 62), (190.6, 46, 90), "grafito", 0.7)
    b.entre((190, -14, 82), (192, 14, 86), "acero_osc", 0.5)
    for s in (-1, 1):
        b.entre((66, s * 60, 66), (182, s * 63, 98.6), "grafito", 0)
        b.entre((100, s * 40, 66), (150, s * 62, 89), "grafito", 2)              # torre trasera
        # vano motor: pared interior y torre de suspension
        b.entre((-176, s * 40, 58), (-62, s * 42, 88), "acero_osc", 0)
        b.entre((-176, s * 40, 86), (-62, s * 64, 89), "acero_osc", 0)
        b.tornillo((-125, s * 47, 89), Z, 2.0, 1.6)
        b.tornillo((-137, s * 47, 89), Z, 1.2, 1.1)
        b.tornillo((-113, s * 47, 89), Z, 1.2, 1.1)
    b.entre((-64, -62, 44), (-61.5, 62, 97), "acero_osc", 0)                       # cortafuegos
    b.entre((-104, 26.5, 62), (-80, 39.5, 85), "negro", 1.2)                       # bateria
    for x, m in ((-99, "naranja"), (-85, "acero")):
        b.cil((x, 33, 84.5), (x, 33, 87.5), 1.6, m, 6)
    b.entre((-152, 27, 66), (-130, 39.5, 84), "crema", 2)                          # deposito de expansion
    b.torno([(3.2, 0), (3.2, 2.2), (0, 2.2)], "negro", Z, (-141, 33, 84), 6)
    b.torno([(5.4, 0), (5.4, 1.4), (3.4, 2.4), (0, 2.4)], "naranja", -Y, (168, -83.4, 84), 6)   # tapon de gasolina
    # morro
    b.entre((-187, -80, 54), (-178, 80, 92), "pintura", 2)
    antifaz(b)
    # paragolpes trasero
    lado(b, [(184, 42), (196, 44), (198, 50), (197, 58), (184, 60)], -80, 80, "grafito", 1.5)
    for y in (-50, 50):
        b.torno([(4, 0), (4, 2.6), (2, 2.6), (2, 0)], "naranja", X, (197, y, 50), 6, aro=True)
    habitaculo(b)
    chasis(b)
    return b


def antifaz(b):
    """Banda oscura de extremos en punta con dos faros hexagonales y tres bocas hexagonales."""
    pts = [(-79, 76), (-70, 91.5), (70, 91.5), (79, 76), (70, 62), (-70, 62)]
    b.prisma(pts, -191, -185, "grafito", 1.2)
    for y in (-23, 0, 23):
        b.torno([(10, 0), (10, 2.2), (8.0, 2.2), (7.4, 0.2)], "aluminio", -X, (-190.4, y, 76.6), 6, aro=True, fase=0)
        b.torno([(8.0, 0), (8.0, 0.4)], "negro", -X, (-190.8, y, 76.6), 6, fase=0)
        for dz in (-2.6, 2.6):
            b.entre((-192, y - 6.5, 76 + dz), (-191, y + 6.5, 77.2 + dz), "aluminio", 0)
    for s in (-1, 1):
        b.torno([(14, 0), (14, 3.2), (11.4, 3.6), (10.6, 1.6)], "crema", -X, (-190, s * 53, 76.6), 6, aro=True, fase=0)


def faros(v=None):
    b = Pz()
    for s in (-1, 1):
        b.torno([(11.2, 0), (11.2, 1.8), (6, 2.8), (0, 2.8)], "faro", -X, (-190.6, s * 53, 76.6), 6, fase=0)
    for y in (-39, -13, 13, 39):
        b.torno([(5.4, 0), (5.4, 1.2), (0, 1.8)], "faro", -X, (-34.4, y, 179.5), 6, fase=0)
    return b


def pilotos(v=None):
    b = Pz()
    for s in (-1, 1):
        b.torno([(8.5, 0), (8.5, 1.6), (5, 2.4), (0, 2.4)], "piloto", X, (189.4, s * 62, 80), 6, fase=0)
    return b


def habitaculo(b):
    """La luneta cuelga hacia delante: con los tirantes, es la silueta del coche."""
    zb, zt, yb, yt = Z_CINTURA - 1.5, 169.0, 80.0, 66.0
    abajo, arriba = (-60, -16, 62), (-26, -2, 80)                                 # x de los montantes
    c = Pz()
    B = {(i, s): Vector((x, s * yb, zb)) for i, x in enumerate(abajo) for s in (-1, 1)}
    T = {(i, s): Vector((x, s * yt, zt)) for i, x in enumerate(arriba) for s in (-1, 1)}
    for s in (-1, 1):
        ventana(c, [B[1, s], B[2, s], T[2, s], T[1, s]], 5.0, 1.6, "pintura", [(0.16, 0.34), (0.40, 0.45)])
        ventana(c, [B[0, s], B[1, s], T[1, s], T[0, s]], 3.6, 1.6, "pintura")
    ventana(c, [B[0, -1], B[0, 1], T[0, 1], T[0, -1]], 5.0, 1.6, "pintura", [(0.14, 0.32), (0.37, 0.42)])
    ventana(c, [B[2, -1], B[2, 1], T[2, 1], T[2, -1]], 6.0, 1.6, "pintura")
    b.sumar(c)
    # techo crema, algo volado, con nervios y barras
    b.entre((-33, -68.5, 167.5), (86, 68.5, 174), "crema", 2.6)
    for y in (-30, 0, 30):
        b.entre((-12, y - 5, 173), (74, y + 5, 175.2), "crema", 1)
    for s in (-1, 1):
        b.cil((-22, s * 57, 180), (78, s * 57, 180), 1.8, "acero_osc", 6)
        for x in (-14, 28, 70):
            b.entre((x - 2, s * 55.5, 173), (x + 2, s * 58.5, 180), "acero_osc", 0)
        # tirantes hasta la caja
        b.tubo([(81, s * 62, 170), (120, s * 66, 142), (174, s * 71, 100)], 3.0, "acero_osc", 6)
        b.entre((162, s * 63, 98), (183, s * 78, 102), "acero_osc", 1)
        b.tornillo((166, s * 71, 102), Z, 1.5, 1.2)
        b.tornillo((179.5, s * 71, 102), Z, 1.5, 1.2)
    b.cil((120, -66, 142), (120, 66, 142), 2.4, "acero_osc", 6)
    # visera con cuatro focos
    b.entre((-34, -52, 173.5), (-28, 52, 186), "grafito", 1.6)
    for y in (-39, -13, 13, 39):
        b.torno([(7.2, 0), (7.2, 1.4), (5.6, 1.4), (5.2, 0.4)], "aluminio", -X, (-34, y, 179.5), 6, aro=True, fase=0)
    # limpiaparabrisas
    b.tubo([(-60.5, 8, 101), (-50.5, 40, 122)], 0.7, "negro", 4)
    b.tubo([(-60.5, -38, 101), (-50.5, -6, 122)], 0.7, "negro", 4)


def chasis(b):
    for s in (-1, 1):
        b.entre((-178, s * 27, 38), (184, s * 33, 46), "acero_osc", 0)
    for x in (-172, -72, 60, 176):
        b.entre((x - 3, -33, 39), (x + 3, 33, 45), "acero_osc", 0)
    b.torno([(13.5, 0), (13.5, 4), (8, 20)], "aluminio", X, (-84.5, 0, MOTOR.z), 12)   # campana de la caja de cambios
    b.cil((-62, 0, 42), (111, 0, 36), 2.6, "acero", 8)                             # transmision
    b.tubo([(-82, 15.6, 57), (-60, 20, 40), (100, 20, 40), (120, 44, 47), (199, 44, 47)], 3.0, "hierro", 8, boca=True)
    b.entre((-8, 16, 34), (52, 26, 43), "hierro", 2)
    b.torno([(6, -7), (8, -4), (8, 4), (6, 7)], "acero_osc", Y, (-EJE_X, 0, Z_EJE), 8)


# ------------------------------------------------------------------ capos (origen en la bisagra)
def z_capo(x, y, extra=0.0):
    f = min(1.0, max(0.0, (x + 186) / 125))
    morro = 5.0 * max(0.0, (-170 - x) / 16) ** 2
    return 92.5 + 7.0 * f + (6.5 + extra) * (1 - (abs(y) / 60) ** 2) - morro


def capo(v):
    b = Pz()
    col = VAR[v][0]
    ex = 4.5 if v == "b" else 0.0
    if v == "b":         # liso: abombado, sin una sola abertura
        xs, ys = [-190, -183, -174, -140, -100, -62], [-60, -45, -22, 0, 22, 45, 60]
        rejilla(b, xs, ys, lambda x, y: z_capo(x, y, ex), 2.2, "pintura", mat_bajo="grafito")
        for s in (-1, 1):
            rejilla(b, xs[1:], [s * 30 - 1.6, s * 30 + 1.6], lambda x, y: z_capo(x, y, ex) + 0.5, 1.4, col)
    else:
        xs, ys = [-186, -181, -172, -149, -82, -62], [-60, -42, -17, 17, 42, 60]
        rejilla(b, xs, ys, z_capo, 2.2, "pintura", [(3, 2)] if v == "serie" else [(3, 1), (3, 3)], "grafito")
    if v == "serie":     # ventana por la que asoman las levas
        za, zb = z_capo(-151, 0) + 0.9, z_capo(-80, 0) + 0.9          # el marco sigue la pendiente
        for s in (-1, 1):
            lado(b, [(-154, za - 6), (-154, za), (-77, zb), (-77, zb - 6)], min(s * 16, s * 21), max(s * 16, s * 21), "grafito", 1.0)
        for x, z in ((-151, za), (-80, zb)):
            b.entre((x - 3, -20, z - 6), (x + 3, 20, z + 0.3), "grafito", 1.0)
            for s in (-1, 1):
                b.tornillo((x, s * 18.5, z), Z, 1.5, 1.1)
    if v == "a":         # dos baterias de lamas levantadas y un lomo central
        for s in (-1, 1):
            for k in range(5):
                x = -141 + k * 13
                b.caja((x, s * 29.5, z_capo(x, 29.5) + 2.6), (13.5, 25, 1.6), col, 0.4, Matrix.Rotation(math.radians(-24), 3, "Y"))
            for y in (16.5, 42.5):
                za, zb = z_capo(-150, y), z_capo(-76, y)
                lado(b, [(-151, za - 2), (-151, za + 2), (-138, z_capo(-138, y) + 8), (-76, zb + 8), (-73, zb - 2)],
                     s * y - 0.9, s * y + 0.9, "azul_osc", 0.4)
        lado(b, [(-170, 97), (-158, 107.5), (-74, 112), (-66, 104)], -13.5, 13.5, "pintura", 2)
    for s in (-1, 1):    # cierres y bisagras
        b.entre((-181, s * 40, z_capo(-176, 40) - 3), (-171, s * 46, z_capo(-171, 43, ex) + 1.6), "grafito", 0.8)
        b.tornillo((-176, s * 43, z_capo(-173, 43, ex) + 1.2), Z, 2.0, 1.4)
        b.cil((-61, s * 36, 99.6), (-61, s * 48, 99.6), 1.8, "acero_osc", 6)
    return b


# ------------------------------------------------------------------ frontal, alerones y bajos
def splitter(v):
    b = Pz()
    c, c2 = VAR[v]
    ganchos = {"serie": (-200.5, 58), "a": (-195.5, 58), "b": None}[v]
    if v == "serie":     # paragolpes normal
        b.prisma([(-82, 47), (-76, 42), (76, 42), (82, 47), (82, 58), (76, 61), (-76, 61), (-82, 58)], -201, -184, "grafito", 2)
        b.prisma([(-44, 44), (44, 44), (38, 57), (-38, 57)], -203, -200, "acero", 1)
        for s in (-1, 1):
            b.entre((-194, s * 70, 43.5), (-176, s * 86, 59.5), "grafito", 2)
    elif v == "a":       # labio largo con derivas y tirantes
        b.prisma([(-82, 47), (-76, 42), (76, 42), (82, 47), (80, 56), (-80, 56)], -196, -184, "grafito", 1.6)
        planta(b, [(-206, -90), (-224, -60), (-228, 0), (-224, 60), (-206, 90), (-172, 90), (-172, -90)], 29, 32, c, 0.8)
        b.entre((-192, -70, 31), (-184, 70, 44), "negro", 0)
        for s in (-1, 1):
            b.entre((-192, s * 70, 32), (-176, s * 86, 58), "grafito", 1.5)
            lado(b, [(-222, 29), (-222, 37), (-196, 50), (-176, 50), (-176, 29)], s * 90 - 1.2, s * 90 + 1.2, c2, 0.4)
            b.cil((-216, s * 38, 32), (-195, s * 38, 52), 1.3, "acero", 6)
            b.tornillo((-216, s * 38, 32.4), Z, 1.8, 1.4)
    else:                # defensa corta de tubo
        b.prisma([(-50, 46), (-44, 41), (44, 41), (50, 46), (50, 58), (44, 61), (-44, 61), (-50, 58)], -198, -184, "grafito", 2)
        b.tubo(codos([(-190, -46, 52), (-206, -40, 54), (-208, -31, 88), (-208, 31, 88), (-206, 40, 54), (-190, 46, 52)], 8, 2), 3.0, c, 8)
        b.cil((-207, -36, 68), (-207, 36, 68), 2.2, c, 8)
        for s in (-1, 1):
            b.cil((-207.5, s * 14, 54), (-208, s * 14, 88), 1.9, c2, 6)
            b.tornillo((-198, s * 28, 52), -X, 2.2, 1.6)
    if ganchos:
        for s in (-1, 1):
            b.torno([(4.2, 0), (4.2, 3), (2.1, 3), (2.1, 0)], "naranja", -X, (ganchos[0], s * ganchos[1], 51), 6, aro=True)
    return b


def ala(b, cuerda, envergadura, grueso, mat):
    """Perfil invertido centrado en el eje de giro; borde de ataque hacia -X."""
    c, g = cuerda, grueso
    pts = [(-0.42 * c, 0.1 * g), (-0.36 * c, 0.55 * g), (-0.1 * c, 0.6 * g), (0.3 * c, 0.75 * g), (0.58 * c, 1.15 * g),
           (0.58 * c, 0.9 * g), (0.3 * c, 0.1 * g), (0, -0.5 * g), (-0.25 * c, -0.55 * g), (-0.4 * c, -0.3 * g)]
    return lado(b, pts, -envergadura / 2, envergadura / 2, mat)


def aleron(v):
    """Soportes fijos (origen: ANCLA_ALERON)."""
    b = Pz()
    c, c2 = VAR[v]
    if v == "b":         # sin aleron: tapas en los anclajes
        for s in (-1, 1):
            b.torno([(7, 0), (7, 1.6), (4.5, 3.2), (0, 3.2)], c, Z, (184, s * 44, 99), 6)
            b.tornillo((184, s * 44, 102.1), Z, 2.0, 1.4)
        return b
    p = PIVOTE[v]
    for s in (-1, 1):
        y = s * 44
        b.entre((175, y - 5, 98), (191, y + 5, 101), "grafito", 0.8)
        for x in (178, 188):
            b.tornillo((x, y + s * 3, 100.8), Z, 1.3, 1.1)
        if v == "serie":
            lado(b, [(177, 100), (191, 100), (189, 110), (186, 112), (183, 110)], y - 1.3, y + 1.3, "acero_osc", 0.4)
        else:
            lado(b, [(172, 100), (189, 100), (188, 140), (191, 174), (188, 178), (184, 178), (181, 174), (176, 140)], y - 1.4, y + 1.4, c2, 0.5)
            lado(b, [(178, 108), (184, 108), (183, 134), (180, 134)], y - 1.6, y + 1.6, "negro", 0)
        b.cil((p.x, y - 3, p.z), (p.x, y + 3, p.z), 2.2, "naranja", 6)
    if v == "a":
        b.cil((181, -44, 138), (181, 44, 138), 1.6, "acero", 6)
    return b


def aleron_hoja(v):
    """Hoja movil, modelada a 0 grados con su eje en el origen (se coloca en PIVOTE)."""
    b = Pz()
    c, c2 = VAR[v]
    if v == "serie":
        ala(b, 24, 150, 2.6, "grafito")
        for s in (-1, 1):
            lado(b, [(-11, -2.4), (-11, 2), (13, 4.6), (15, 3), (13, -2.4)], s * 75 - 1.2, s * 75 + 1.2, "acero_osc", 0.4)
    else:
        ala(b, 34, 172, 3.6, c)
        t = ala(Pz(), 13, 172, 1.8, c)                                           # segundo plano: rendija visible
        b.sumar(t, Matrix.Translation((22, 0, 6.6)) @ Matrix.Rotation(math.radians(-22), 4, "Y"))
        for s in (-1, 1):
            lado(b, [(-19, -9), (-19, 5), (-8, 11), (31, 15), (31, -2), (20, -9)], s * 86 - 1.2, s * 86 + 1.2, c2, 0.5)
    for y in (-44, 44):
        b.cil((0, y - 4.5, 0), (0, y + 4.5, 0), 1.7, "acero_osc", 6)
    return b


def bajos(v):
    b = Pz()
    c, c2 = VAR[v]
    if v == "a":         # fondo plano y difusor
        pts = [(-184, -60), (-172, -60), (-166, -40), (-84, -40), (-76, -62), (76, -62), (84, -40), (107, -40)]
        planta(b, pts + [(x, -y) for x, y in reversed(pts)], 21, 23, c, 0.5)
        # registro abierto bajo el diferencial, que con suspension alta queda por debajo de la chapa
        rejilla(b, [106, 140, 165, 192], [-40, -19, 19, 40], lambda x, y: 23 + 14 * ((x - 106) / 86) ** 1.3, 1.6, c, [(0, 1)])
        for y in (-40, -20, 0, 20, 40):
            x0 = 112 if abs(y) == 40 else 142
            lado(b, [(x0, 23 if x0 < 140 else 26), (150, 27.5), (196, 38), (198, 24), (x0 + 6, 20)], y - 0.8, y + 0.8, c2)
        for s in (-1, 1):
            b.entre((-74, s * 60, 21), (74, s * 63, 34), c2, 0.8)
            for x in (-60, 0, 60):
                b.tornillo((x, s * 50, 21), -Z, 2.0, 1.3)
    else:                # chapa de acero doblada delante y estribos de tubo
        rejilla(b, [-196, -170, -70, -58], [-46, -16, 16, 46],
                lambda x, y: 50 if x < -190 else (26 if x < -65 else 32), 2.4, "acero")
        for y in (-31, 0, 31):
            rejilla(b, [-197, -170.5, -71], [y - 3, y + 3], lambda x, y: 48.8 if x < -190 else 24.4, 2.4, c)
        for s in (-1, 1):
            for x in (-160, -80):
                b.tornillo((x, s * 40, 23.8), -Z, 2.2, 1.6)
            b.tubo(codos([(-74, s * 72, 40), (-66, s * 94, 33), (66, s * 94, 33), (74, s * 72, 40)], 8, 2), 3.4, c, 8)
            for x in (-34, 34):
                b.cil((x, s * 70, 38), (x, s * 93, 33), 2.0, c2, 6)
    return b


# ------------------------------------------------------------------ ruedas (origen en el buje, cara exterior -Y)
def rueda(v):
    b = Pz()
    c, c2 = VAR[v]
    R = RADIO[v]
    W, rl = {"serie": (12, 21), "a": (12.5, 19.5), "b": (13.5, 25.5)}[v]          # medio ancho y radio de llanta
    n = {"serie": 20, "a": 18, "b": 24}[v]
    fondo = R - {"serie": 1.8, "a": 4.2, "b": 0}[v]                               # donde nacen los tacos
    hombro = {"serie": 2.4, "a": 2.0, "b": 3.4}[v]
    perfil = [(rl, -W + 1.5), (rl + 1.5, -W), (fondo - hombro - 3, -W - 0.6), (fondo, -W + hombro)]
    espejo = [(r, -y) for r, y in reversed(perfil)]
    if v == "b":
        for y in (-5.5, 5.5):
            perfil += [(fondo, y - 1.1), (fondo - 1.2, y - 0.6), (fondo - 1.2, y + 0.6), (fondo, y + 1.1)]
    perfil += espejo + [(rl - 1.2, W - 2.5), (rl - 1.2, -W + 2.5)]
    b.torno(perfil, ["goma"] * (len(perfil) - 3) + ["acero_osc"] * 3, Y, (0, 0, 0), n, aro=True)
    if v != "b":
        k, t, dz, dy, g = {"serie": (16, (8.4, 9.2, 2.6), 1.5, 6.2, 14), "a": (13, (8.0, 12.6, 5.4), 2.9, 7.6, 20)}[v]
        for i in range(k):
            for s in (-1, 1):
                m = Matrix.Rotation(2 * math.pi * (i + 0.25 * s) / k, 3, "Y")
                taco(b, m @ Vector((0, s * dy, R - dz)), t, m @ Matrix.Rotation(math.radians(s * g), 3, "Z"))
    # llanta
    cara = -W + 3.2
    claro = "aluminio" if v == "serie" else c
    b.torno([(rl + 0.6, -W + 0.2), (rl + 0.6, -W - 1.0), (rl - 2.2, -W - 1.0), (rl - 3.0, -W + 4.0)], claro, Y, (0, 0, 0), n, aro=True)
    radios, ancho = {"serie": (6, 6.0), "a": (4, 9.5), "b": (10, 2.4)}[v]
    for i in range(radios):
        m = Matrix.Rotation(2 * math.pi * i / radios, 3, "Y")
        largo = rl - 5.5
        b.caja(m @ Vector((0, cara, 3.5 + largo / 2)), (ancho, 2.6, largo), claro, 0, m)
    b.torno([(7.5, 4), (7.5, -1.6), (6, -2.6), (0, -2.6)], "aluminio" if v == "serie" else c2, Y, (0, cara, 0), 12)
    if v == "a":         # aro atornillado
        for i in range(8):
            a = 2 * math.pi * (i + 0.5) / 8
            b.torno([(1.3, 0), (1.3, 1.0), (0, 1.2)], "naranja", -Y, ((rl - 0.8) * math.cos(a), -W - 0.8, (rl - 0.8) * math.sin(a)), 6)
    b.torno([(4.4, 0), (4.4, 2.4), (3.0, 3.6), (0, 3.6)], "naranja", -Y, (0, cara - 2.4, 0), 6)  # tuerca central
    return b


def taco(b, p, t, m):
    """Bloque de goma sin cara inferior y con la superior mas pequena (10 triangulos)."""
    a, c = ([b.bm.verts.new(p + m @ Vector((sx * t[0] / 2 * k, sy * t[1] / 2 * k, z * t[2])))
             for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, k in ((-0.5, 1.0), (0.5, 0.82)))
    for i in range(4):
        k = (i + 1) % 4
        b._cara([a[i], a[k], c[k], c[i]], "goma")
    b._cara(c, "goma")


# ------------------------------------------------------------------ suspension (origen en el buje; +Y hacia el centro)
def suspension(v):
    b = Pz()
    c, c2 = VAR[v]
    h = ALTURA[v]
    b.torno([(13.5, 0), (13.5, 1.6)], "acero", Y, (0, 1.5, 0), 14)                # disco de freno
    b.entre((8, -0.5, -5), (14, 5.5, 5), "acero_osc", 0.8)                        # pinza
    b.entre((-3.5, 3, -9), (3.5, 10, 9), "acero_osc", 0.8)                        # mangueta
    b.cil((0, 8, 0), (0, 65, 0), 2.3, "acero", 6)                                 # palier
    p0, p1 = Vector((0, 17, -7)), Vector((0, 31, 48 + h))
    if v == "b":         # brazo de chapa ancha
        planta(b, [(-4, 6), (4, 6), (15, 44), (9, 44), (0, 24), (-9, 44), (-15, 44)], -10.5, -7, c2, 0.5)
        b.entre((-6, 14, -10), (6, 20, -6), c2, 0.6)
    else:                # dos tubos, arqueados en la alta
        br = "acero_osc" if v == "serie" else c2
        for s in (-1, 1):
            b.tubo([(s * 2.5, 6, -8), (s * 9, 26, -8 if v == "serie" else 0), (s * 14, 44, -6 + h)], 2.0 if v == "serie" else 2.5, br, 6)
        b.entre((-6, 14, -9.5), (6, 20, -6), br, 0.6)
    # amortiguador y muelle helicoidal
    d, L = (p1 - p0).normalized(), (p1 - p0).length
    b.cil(p0, p0 + d * L * 0.5, {"serie": 2.4, "a": 2.0, "b": 3.0}[v], "grafito", 8)
    b.cil(p0 + d * L * 0.5, p1, 1.1, "acero", 6)
    rm, hilo, vueltas = {"serie": (5.0, 0.95, 5), "a": (4.4, 0.8, 7), "b": (6.2, 1.5, 4)}[v]
    a0, a1, m, n = 0.24 * L, 0.93 * L, M.marco(d), vueltas * 7
    b.tubo([p0 + m @ Vector((rm * math.cos(2 * math.pi * i / 7), rm * math.sin(2 * math.pi * i / 7), a0 + (a1 - a0) * i / n))
            for i in range(n + 1)], hilo, {"serie": "cobre", "a": "azul", "b": "amarillo"}[v], 4)
    for a in (a0 - 1.2, a1):
        b.torno([(rm + 1.4, 0), (rm + 1.4, 1.2)], "acero_osc", d, p0 + d * a, 8)
    if v == "a":         # deposito aparte: largo recorrido
        b.cil(p0 + Vector((7.5, 0, 12)), p0 + Vector((7.5, 4, 32)), 2.2, c, 8)
    b.torno([(3.4, 0), (3.4, 1.6), (0, 1.6)], "naranja", d, p1, 6)
    return b


# ------------------------------------------------------------------ transmision (origen en el centro del eje trasero)
def diferencial(v):
    b = Pz()
    c, c2 = VAR[v]
    for s in (-1, 1):
        b.cil((0, s * 9, 0), (0, s * 14.5, 0), 3.4, "acero", 10)
    if v == "serie":     # abierto: jaula con satelites a la vista
        for s in (-1, 1):
            b.torno([(8.6, 0), (8.6, 2.2), (5, 3.2)], "crema", s * Y, (0, s * 6, 0), 12)
            b.torno([(6.4, 0), (4.0, 3.4)], "acero", -s * Y, (0, s * 6, 0), 10)
            b.torno([(4.6, 0), (2.6, 3.0)], "acero_osc", -s * Z, (0, 0, s * 6), 8)
            b.entre((s * 7.4 - 1, -6.2, -2.4), (s * 7.4 + 1, 6.2, 2.4), "naranja", 0.3)
        b.cil((0, 0, -8), (0, 0, 8), 1.2, "acero_osc", 6)
    elif v == "a":       # autoblocante: paquete de discos
        for i in range(6):
            r = 8.8 if i % 2 == 0 else 7.0
            b.torno([(r, 0), (r, 1.7)], c if i % 2 == 0 else "acero", Y, (0, -7.4 + i * 2.6, 0), 14)
        b.cil((0, -8, 0), (0, 8.4, 0), 5.4, c2, 10)
        for k in range(4):
            a = math.pi / 4 + k * math.pi / 2
            b.cil((8 * math.cos(a), -9, 8 * math.sin(a)), (8 * math.cos(a), 9.6, 8 * math.sin(a)), 1.0, "naranja", 6)
    else:                # bloqueado: carrete macizo con collar dentado
        b.torno([(8.8, -7), (8.8, 1)], c, Y, (0, 0, 0), 6)
        lado(b, engranaje(8.0, 6.4, 10), 2.4, 6.4, c2)
        b.cil((0, -8.5, 0), (0, 8.5, 0), 5.0, "acero_osc", 10)
        lado(b, [(-12, -3), (-7, -3), (-7, 3), (-12, 3)], -5, 7, "acero", 0.5)
    return b


def final(v):
    """Corona (al costado del diferencial) y pinon de ataque."""
    b = Pz()
    c, c2 = VAR[v] if v != "serie" else ("acero", "acero_osc")
    rc, dc, rp, dp = {"serie": (9.6, 26, 3.6, 8), "a": (11.2, 34, 2.6, 6), "b": (8.4, 20, 4.9, 11)}[v]
    y0 = 10.0
    lado(b, engranaje(rc, rc - 1.3, dc), y0, y0 + 2.6, c)
    b.torno([(rc - 1.6, 0), (rc - 2.6, 1.6), (4.2, 1.6)], c2, Y, (0, y0 + 2.4, 0), 14)
    for k in range(6):
        a = k * math.pi / 3
        b.torno([(0.9, 0), (0.9, 0.7), (0, 1.0)], "naranja", Y, ((rc - 3.6) * math.cos(a), y0 + 3.9, (rc - 3.6) * math.sin(a)), 6)
    x1 = -(rc + rp - 1.2)
    lado(b, [(x1 + p, q) for p, q in engranaje(rp, rp - 1.1, dp)], y0 - 0.8, y0 + 3.4, c)
    b.cil((x1, y0 - 4, 0), (x1, y0 + 6, 0), 1.3, "acero_osc", 8)
    return b


# ------------------------------------------------------------------ catalogo
RUEDAS = [("di", -1, -1), ("dd", -1, 1), ("ti", 1, -1), ("td", 1, 1)]             # delantera/trasera izquierda/derecha
EN_CUERPO, EN_EJE = ["suspension", "neumaticos"], ["neumaticos"]
CERO = Vector((0, 0, 0))
# base: (constructor, variantes, hueco, grupo, vector de despiece en cm, origen, alturas que le suben)
CATALOGO = {
    "carroceria":         (carroceria, [None], None, "carroceria", (0, 0, 0), CERO, EN_CUERPO),
    "carroceria_faros":   (faros, [None], None, "carroceria", (0, 0, 0), CERO, EN_CUERPO),
    "carroceria_pilotos": (pilotos, [None], None, "carroceria", (0, 0, 0), CERO, EN_CUERPO),
    "capo":         (capo, ["serie", "a", "b"], "capo", "carroceria", (0, 0, 70), BISAGRA, EN_CUERPO),
    "splitter":     (splitter, ["serie", "a", "b"], "splitter", "aire", (-70, 0, 0), Vector((-184, 0, 50)), EN_CUERPO),
    "aleron":       (aleron, ["serie", "a", "b"], "aleron", "aire", (50, 0, 40), ANCLA_ALERON, EN_CUERPO),
    "aleron_hoja":  (aleron_hoja, ["serie", "a"], "aleron", "aire", (50, 0, 75), None, EN_CUERPO),
    "bajos":        (bajos, ["a", "b"], "bajos", "aire", (0, 0, -45), Vector((0, 0, 22)), EN_CUERPO),
    "neumaticos":   (rueda, ["serie", "a", "b"], "neumaticos", "ruedas", (0, -75, 0), None, EN_EJE),
    "suspension":   (suspension, ["serie", "a", "b"], "suspension", "ruedas", (0, -30, 0), None, EN_EJE),
    "diferencial":  (diferencial, ["serie", "a", "b"], "diferencial", "ruedas", (90, 0, 0), Vector((EJE_X, 0, Z_EJE)), EN_EJE),
    "final":        (final, ["serie", "a", "b"], "final", "ruedas", (90, 45, 0), Vector((EJE_X, 0, Z_EJE)), EN_EJE),
}
LOCALES = {"neumaticos", "suspension", "aleron_hoja", "diferencial", "final"}     # se modelan ya alrededor de su origen
IDS = {  # variantes a y b -> id en roblox/src/shared/config/Piezas.luau
    "capo": ("salidas", "liso"), "splitter": ("largo", "corta"), "aleron": ("alto", "sin"), "bajos": ("planos", "protector"),
    "neumaticos": ("tacos", "blandos"), "suspension": ("alta", "baja"), "diferencial": ("autoblocante", "bloqueado"),
    "final": ("corto", "largo"),
}


def nombre(base, v):
    if v is None:
        return "coche_" + base
    if base == "aleron_hoja":
        return f"coche_aleron_{v}_hoja"
    return f"coche_{base}_{v}"


def instancias(base, v):
    """[(posicion cm con todo de serie, giro vertical en grados, rueda)]."""
    if base in ("neumaticos", "suspension"):
        return [(Vector((sx * EJE_X, sy * Y_RUEDA, Z_EJE)), 0.0 if sy < 0 else 180.0, e) for e, sx, sy in RUEDAS]
    if base == "aleron_hoja":
        return [(PIVOTE[v], 0.0, None)]
    return [(CATALOGO[base][5], 0.0, None)]


def sube(base, eleccion):
    """Altura extra (cm) de una pieza con la suspension y los neumaticos elegidos."""
    e = eleccion or {}
    h = ALTURA[e.get("suspension", "serie")] if "suspension" in CATALOGO[base][6] else 0.0
    return h + RADIO[e.get("neumaticos", "serie")] - RADIO["serie"]


def material_aparte(n):
    m = bpy.data.materials.get(n)
    if not m:
        m = bpy.data.materials.new(n)
        m.use_nodes = True
        p = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
        color, rug = APARTE[n]
        p.inputs["Base Color"].default_value = [((c + 0.055) / 1.055) ** 2.4 for c in M.srgb(color)] + [1]
        p.inputs["Roughness"].default_value, p.inputs["Metallic"].default_value = rug, 0.0
    return m


def suavizar(o):
    """Biseles redondeados sin mas triangulos: normales ponderadas por area."""
    o.data.set_sharp_from_angle(angle=math.radians(50))
    m = o.modifiers.new("normales", "WEIGHTED_NORMAL")
    m.keep_sharp, m.weight = True, 100


def construir(solo=None, limpiar=True):
    """Objetos unicos {nombre: objeto}. Pintura y cristal van aparte, con sufijo y el mismo origen."""
    if limpiar:
        bpy.ops.wm.read_factory_settings(use_empty=True)
    sal = {}
    for base, (f, vs, *_r) in CATALOGO.items():
        if solo and base not in solo:
            continue
        for v in vs:
            pz = f(v)
            org = CERO if base in LOCALES else instancias(base, v)[0][0]
            partes = [(pz, None)]
            for mat in APARTE:
                i = M.INDICE[mat]
                if any(c.material_index == i for c in pz.bm.faces):
                    otra = Pz()
                    otra.bm.free()
                    otra.bm = pz.bm.copy()
                    bmesh.ops.delete(pz.bm, geom=[c for c in pz.bm.faces if c.material_index == i], context="FACES")
                    bmesh.ops.delete(otra.bm, geom=[c for c in otra.bm.faces if c.material_index != i], context="FACES")
                    partes.append((otra, mat))
            for p, mat in partes:
                o = M.a_objeto(p, nombre(base, v) + ("_" + mat if mat else ""), org)
                o["base"], o["var"] = base, v or ""
                if mat:
                    o.data.materials.clear()
                    o.data.materials.append(material_aparte(mat))
                suavizar(o)
                sal[o.name] = o
    return sal


def matriz(pos, giro=0.0, inclina=0.0, extra=CERO):
    """giro: vertical. inclina: eje lateral, positivo sube la parte de atras."""
    return Matrix.Translation((pos + extra) * ESCALA) @ Matrix.Rotation(math.radians(giro), 4, "Z") \
        @ Matrix.Rotation(math.radians(-inclina), 4, "Y")


def montaje(objs, eleccion=None, despiece=0.0, abierto=0.0, angulo=4.0):
    """[(nombre, matriz)] del coche completo, en studs."""
    e, sal = eleccion or {}, []
    for nom, o in objs.items():
        base = o["base"]
        hueco, d = CATALOGO[base][2], Vector(CATALOGO[base][4])
        if hueco and o["var"] != e.get(hueco, "serie"):
            continue
        for pos, giro, et in instancias(base, o["var"] or None):
            dd = Vector((d.x, -d.y if et and pos.y > 0 else d.y, d.z))
            inc = {"capo": -abierto, "aleron_hoja": angulo}.get(base, 0.0)
            sal.append((nom, matriz(pos + Z * sube(base, e), giro, inc, dd * despiece)))
    return sal


# ------------------------------------------------------------------ exportacion
A_WEB = Matrix.Rotation(math.radians(90), 4, "Z")          # el coche pasa a mirar hacia -Y de Blender = +Z de glTF


def web(v, n=4):
    """Blender (x, y, z) -> web (-y, z, -x)."""
    return [round(-v[1], n) + 0.0, round(v[2], n) + 0.0, round(-v[0], n) + 0.0]


NOTAS_WEB = {
    "archivo": "web/coche.glb",
    "ejes": "Metros, Y arriba, el coche mira hacia +Z y su izquierda es +X. Origen en el suelo, centro entre ejes, todo de serie.",
    "colocar": "Un nodo por pieza, geometria relativa a su punto de montaje y ya colocado en montaje[0]. Ocultar las variantes no elegidas. "
               "nodo.position.set(...posicion); nodo.rotation.set(0, rad(giro_y), 0). centro_malla solo informa: no sumarlo.",
    "repetidas": "neumaticos y suspension: una malla, la delantera izquierda. Clonar en las 4 entradas de montaje; las de la derecha llevan giro_y 180.",
    "alturas": "Sumar a posicion.y las alturas de los huecos nombrados en sube_con, segun la variante montada (tabla 'alturas').",
    "ruedas": "grupo.position = posicion; grupo.rotation.y = direccion (positivo gira a la izquierda; solo delanteras). Dentro, "
              "nodo.rotation.x = distancia / radio (positivo avanza). Dentro, la malla con rotation.y = rad(giro_y).",
    "capo": "nodo.rotation.x = -rad(apertura): 0 cerrado, 60 abierto. El origen es la bisagra.",
    "aleron": "coche_aleron_X_hoja.rotation.x = +rad(angulo): sube el borde trasero y crece la carga. Modelada a 0 grados.",
    "grupos": "coche_capo_X lleva dos materiales: GLTFLoader lo entrega como Group con ese nombre. Buscar con getObjectByName.",
    "materiales": "'pintura': material.color.set('#rrggbb') cambia todo el coche. 'cristal': lunas opacas y brillantes. 'coche': el resto, color por "
                  "vertice y textura metal/rugosidad de 64 px incrustada. coche_carroceria_faros y _pilotos son mallas aparte: clonar su material para "
                  "encenderlas con emissive.",
    "extensiones": "KHR_mesh_quantization (normales de 8 bits); GLTFLoader la lee sin decodificador. Sin Draco.",
    "luz": "Con metal hace falta entorno: scene.environment con RoomEnvironment basta.",
}


def ficha(o, nom, ejes, k, pintura=None):
    """Datos de una pieza en los ejes dados; k = unidades de destino por cm."""
    base, v = o["base"], o["var"] or None
    _f, _v, hueco, grupo, d, _o, suben = CATALOGO[base]
    lo = Vector(min(p.co[i] for p in o.data.vertices) for i in range(3)) / ESCALA * k
    hi = Vector(max(p.co[i] for p in o.data.vertices) for i in range(3)) / ESCALA * k
    d, mon = Vector(d), []
    for p, giro, et in instancias(base, v):
        m = {"posicion": ejes(p * k), "giro_x": 0.0, "giro_y": giro}
        if et:
            m["rueda"] = et
            m["despiece_eje"] = ejes(Vector((d.x, -d.y if p.y > 0 else d.y, d.z)).normalized())
        mon.append(m)
    f = {
        "hueco": hueco, "variante": v,
        "pieza": None if not hueco else ("serie" if v == "serie" else IDS[hueco]["ab".index(v)]),
        "triangulos": tris(o), "dimensiones": [abs(x) for x in ejes(hi - lo)], "centro_malla": ejes((hi + lo) / 2),
        "montaje": mon, "sube_con": suben,
        "despiece": {"grupo": grupo, "eje": ejes(d.normalized()) if d.length else [0, 0, 0], "distancia": round(d.length * k, 3)},
    }
    if pintura is not None:
        f["pintura"] = pintura
    return f


def alturas(k):
    e = lambda q: {n: round(x * k, 4) for n, x in q.items()}  # noqa: E731
    return {"suspension": e(ALTURA), "neumaticos": e({n: r - RADIO["serie"] for n, r in RADIO.items()})}


def unir(objs):
    """Copias para la web: un objeto por pieza (el capo junta detalles y pintura), en metros y mirando a +Z."""
    sal = {}
    for nom, o in objs.items():
        c = o.copy()
        c.data = o.data.copy()
        c.data.transform(A_WEB @ Matrix.Scale(0.01 / ESCALA, 4))
        bpy.context.scene.collection.objects.link(c)
        sal[nom] = c
    for nom in [n for n in sal if n.startswith("coche_capo") and n.endswith("_pintura")]:
        base = nom[:-len("_pintura")]
        for o in bpy.context.scene.objects:
            o.select_set(o in (sal[base], sal[nom]))
        bpy.context.view_layer.objects.active = sal[base]
        bpy.ops.object.join()
        del sal[nom]
    for nom in list(sal):
        o = sal[nom]
        p, giro, _e = instancias(o["base"], o["var"] or None)[0]
        o.matrix_world = Matrix.Translation(A_WEB @ (p * 0.01))
        if nom in objs:
            objs[nom].name = "_" + nom
        o.name = nom
    return sal


def exportar(objs):
    os.makedirs(WEB, exist_ok=True)
    rob = {}
    for nom, o in objs.items():
        o.matrix_world = matriz(*instancias(o["base"], o["var"] or None)[0][:2])
        rob[nom] = ficha(o, nom, rbx, ESCALA, nom.endswith("_pintura"))
    for canal in ("color", "metal", "rugosidad"):
        im = M.imagen_paleta(canal)
        im.filepath_raw, im.file_format = os.path.join(EXPORT, f"paleta_coche_{canal}.png"), "PNG"
        im.save()
    bpy.data.materials["motor"].name = "coche"
    bpy.ops.export_scene.fbx(filepath=os.path.join(EXPORT, "coche.fbx"), object_types={"MESH"}, global_scale=0.01,
                             axis_forward="-Z", axis_up="Y", bake_space_transform=True, mesh_smooth_type="OFF",
                             colors_type="SRGB", bake_anim=False, use_custom_props=False, path_mode="STRIP")
    copias = unir(objs)
    pie = {}
    for nom, o in copias.items():       # medidas en metros ya con los ejes de la web
        f = ficha(objs[nom], nom, web, 0.01)
        ps = [(p.co.x, p.co.z, -p.co.y) for p in o.data.vertices]
        lo, hi = [min(p[i] for p in ps) for i in range(3)], [max(p[i] for p in ps) for i in range(3)]
        f.update(triangulos=tris(o), dimensiones=[round(h - q, 4) for q, h in zip(lo, hi)], centro_malla=[round((h + q) / 2, 4) for q, h in zip(lo, hi)])
        pie[nom] = f
    M.exportar_glb(copias, os.path.join(WEB, "coche.glb"))
    for nom in copias:
        d = copias[nom].data
        bpy.data.objects.remove(copias[nom])
        bpy.data.meshes.remove(d)
    for nom, o in objs.items():
        o.name = nom
    sin = {"coche_bajos_serie": "no existe: de serie se ve el chasis", "coche_aleron_b_hoja": "no existe: B es sin aleron; coche_aleron_b son las tapas de los anclajes"}
    ang = {"serie": {"min": 0, "max": 12, "salida": 4}, "a": {"min": 0, "max": 20, "salida": 4}}
    doc = {
        "unidades": "metros; Y arriba, el coche mira hacia +Z y su izquierda es +X. Los ejes y studs de Roblox, en la clave 'roblox'",
        "origen": "suelo, centro entre ejes, con neumaticos y suspension de serie",
        "medidas": {"largo": 4.04, "batalla": 2 * EJE_X / 100, "via": 2 * Y_RUEDA / 100,
                    "radio_rueda": {n: r / 100 for n, r in RADIO.items()}},
        "alturas": alturas(0.01),
        "motor_carrera": {"posicion": web(MOTOR * 0.01), "escala": 0.1, "giro_y": 90.0, "sube_con": EN_CUERPO,
                          "nota": "para motor_carrera o para el motor completo de motor.glb: grupo.scale.setScalar(0.1); grupo.rotation.y = Math.PI / 2. "
                                  "Con el capo cerrado usar motor_carrera; la admision A y el filtro B sobresalen del capo"},
        "capo": {"eje": [1, 0, 0], "cerrado": 0, "abierto": -60},
        "aleron": {"eje": [1, 0, 0], "signo": 1, "angulo": ang},
        "pintura": {"material": "pintura", "color": "#" + APARTE["pintura"][0]},
        "sin_malla": sin,
        "nota_serie": "coche_splitter_serie es el paragolpes normal: A y B lo sustituyen",
        "piezas": pie,
        "web": NOTAS_WEB,
        "roblox": {
            "archivo": "coche.fbx",
            "unidades": "studs (1 stud = 10 cm), como motor.json; ejes: -X delante, X atras, Y arriba, +Z izquierda del coche (admision)",
            "uso": "part.Size = dimensiones; part.CFrame = base * CFrame.new(posicion + Vector3.new(0, altura, 0)) "
                   "* CFrame.Angles(0, math.rad(giro_y), 0) * CFrame.new(centro_malla)",
            "escala": "La misma que el motor: se escalan juntos. En carrera, Model:ScaleTo(0.36) deja el coche en unos 14 studs",
            "alturas": alturas(ESCALA),
            "motor": {"posicion": rbx(MOTOR * ESCALA), "giro_y": 0.0, "escala": 1, "sube_con": EN_CUERPO},
            "capo": {"eje": [0, 0, 1], "cerrado": 0, "abierto": -60},
            "aleron": {"eje": [0, 0, 1], "signo": 1, "angulo": ang},
            "pintura": "mallas *_pintura y *_cristal con vertices blancos: el color lo pone MeshPart.Color. Mismo origen que la malla sin sufijo",
            "color": {n: "#" + c for n, (c, _r) in APARTE.items()},
            "piezas": rob,
        },
    }
    with open(os.path.join(EXPORT, "coche.json"), "w") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)


def comprobar():
    """Ninguna pieza puede quedar lejos de su montaje: delataria un origen mal puesto."""
    with open(os.path.join(EXPORT, "coche.json")) as f:
        doc = json.load(f)
    malas = [n for ps, k in ((doc["piezas"], 1.0), (doc["roblox"]["piezas"], 0.1)) for n, p in ps.items()
             if not n.startswith(("coche_carroceria", "coche_bajos")) and Vector(p["centro_malla"]).length * k > 0.8]
    if malas:
        raise SystemExit("piezas lejos de su montaje: " + ", ".join(malas))
    print("origenes comprobados")


def informe(objs):
    for nom, o in objs.items():
        print(f"{nom:32s} {tris(o):6d}")
    for v in ("serie", "a", "b"):
        ps = montaje(objs, {h: v for h in IDS})
        co = [m @ p.co for n, m in ps for p in objs[n].data.vertices]
        print("coche", v, sum(tris(objs[n]) for n, _m in ps), "studs",
              [(round(min(p[i] for p in co), 2), round(max(p[i] for p in co), 2)) for i in range(3)])
    print("mallas", len(objs), "triangulos", sum(tris(o) for o in objs.values()))


if __name__ == "__main__":
    objetos = construir()
    informe(objetos)
    exportar(objetos)
    comprobar()
