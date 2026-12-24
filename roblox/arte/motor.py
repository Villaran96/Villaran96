"""Motor desmontable del prototipo: 4 cilindros en linea, seccionado como un motor de museo.

Uso (Blender 5.3 como modulo de Python, sin interfaz):
    python motor.py            genera export/motor.fbx, motor.json y la paleta PNG
    python motor.py web        solo export/web/motor.glb y el campo "web" del JSON
    python motor.py comprobar  ademas busca piezas atravesadas en reposo y girando

Todo se modela en centimetros reales, con el eje del ciguenal en X (z = 0):
    -X = delante (correa, radiador)   +X = detras (volante motor)
    -Y = admision (lado cortado)      +Y = escape      +Z = arriba
Al exportar, 1 stud = 10 cm. Los ejes de Roblox son (x, z, -y).
"""
import json
import math
import os
import struct
import sys

import bpy  # antes que bmesh y mathutils
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

AQUI = os.path.dirname(os.path.abspath(__file__))
EXPORT = os.path.join(AQUI, "export")
ESCALA = 0.1  # studs por centimetro

# ------------------------------------------------------------------ paleta
# nombre: (color sRGB, metal 0-1, rugosidad 0-1). El orden fija la celda de la paleta.
PALETA = {
    "crema":     ("E9DCC0", 0.0, 0.55),  # fundicion pintada: bloque y carter
    "naranja":   ("F2541B", 0.0, 0.45),  # senal: tornillos y caras cortadas
    "aluminio":  ("C6CDD1", 0.45, 0.42),
    "acero":     ("A9B4BB", 0.6, 0.30),
    "acero_osc": ("717D86", 0.45, 0.42),
    "grafito":   ("343B43", 0.1, 0.55),
    "negro":     ("14171A", 0.0, 0.80),
    "hierro":    ("8A5A48", 0.2, 0.65),  # escape de serie
    "azul":      ("1C8FD6", 0.2, 0.38),  # variante A
    "azul_osc":  ("12608F", 0.2, 0.45),
    "amarillo":  ("F7B818", 0.1, 0.40),  # variante B
    "amar_osc":  ("B97F0A", 0.2, 0.45),
    "ceramica":  ("F6F4EC", 0.0, 0.25),
    "cobre":     ("D08A50", 0.5, 0.35),
    "aceite":    ("9A5A10", 0.0, 0.15),
    "goma":      ("22262A", 0.0, 0.85),
}
INDICE = {n: i for i, n in enumerate(PALETA)}
CELDAS = 4  # paleta de 4 x 4

# ------------------------------------------------------------------ medidas (cm)
SEP = 10.6                                # distancia entre cilindros
CIL_X = [-1.5 * SEP, -0.5 * SEP, 0.5 * SEP, 1.5 * SEP]
BANCADA_X = [-2 * SEP, -SEP, 0.0, SEP, 2 * SEP]
SENTIDO = [1, -1, -1, 1]                  # munequilla arriba (1 y 4) o abajo (2 y 3)
R_CIL, R_PISTON, R_CAMISA = 4.30, 4.20, 4.80
MEDIA_CARRERA = {"serie": 4.3, "a": 5.0, "b": 3.6}   # A y B exageradas para que se vean
BIELA = 14.5
ALTO_PISTON = 3.4                         # del bulon a la cabeza
R_BANCADA, R_MUNEQ = 2.6, 2.4
Z_CUBIERTA = 23.0                         # cara superior del bloque
X_BLOQUE = 22.8                           # medio largo
Z_FALDA = -3.0                            # union bloque-carter
CORTE_X, CORTE_Y = SEP, -0.15             # se quita x < CORTE_X, y < CORTE_Y
Z_CULATA0, Z_CULATA1 = 23.3, 31.0
INCL = math.radians(14)                   # valvulas
ASIENTO = Vector((0, 2.35, 24.55))        # centro del plato (lado escape; admision en -y)
LARGO_VALV = 11.2
R_BASE_LEVA = 1.7
EJE_LEVA = ASIENTO + Vector((0, math.sin(INCL), math.cos(INCL))) * (LARGO_VALV + R_BASE_LEVA)
LEVAS = {"serie": (0.95, 62), "a": (0.55, 56), "b": (1.55, 57)}  # alzada, semiduracion (grados de leva)
ENCENDIDO = [0, 540, 180, 360]            # orden 1-3-4-2, grados de ciguenal por cilindro
PICO_ESC, PICO_ADM = 250, 470
X_CORREA, R_PIN_CIG, R_PIN_LEVA = -25.6, 2.6, 5.2
Y_BRIDA, Z_ADM, Z_ESC = 7.6, 27.5, 26.8
MONTA = {                                 # puntos de montaje (cm)
    "volante": Vector((24.4, 0, 0)), "admision": Vector((0, -Y_BRIDA, Z_ADM)),
    "filtro": Vector((24.0, -17.0, 31.0)), "escape": Vector((0, Y_BRIDA, Z_ESC)),
    "radiador": Vector((-42.0, 0, 9.0)), "bujia_z": 28.5,
}
TOMA_ALTA = Vector((-21.4, Y_BRIDA, 29.0))  # manguitos en culata y bloque
TOMA_BAJA = Vector((-20.6, 6.4, 13.0))
VAR = {"serie": None, "a": ("azul", "azul_osc"), "b": ("amarillo", "amar_osc")}
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))


# ------------------------------------------------------------------ constructor
def marco(eje):
    """Matriz 3x3 cuyo Z local apunta a `eje`."""
    return Vector(eje).normalized().to_track_quat("Z", "Y").to_matrix()


class Pz:
    """Malla en construccion, en coordenadas del motor."""

    def __init__(self):
        self.bm = bmesh.new()

    def _cara(self, vs, mat):
        try:
            f = self.bm.faces.new(vs)
        except ValueError:
            return None
        f.material_index = INDICE[mat]
        return f

    def _cerrar(self, caras):
        bmesh.ops.recalc_face_normals(self.bm, faces=[f for f in caras if f and f.is_valid])

    def _bisel(self, verts, ancho, aristas=None):
        es = aristas or list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(self.bm, geom=es, offset=ancho, segments=1, affect="EDGES",
                        profile=0.5, clamp_overlap=True, material=-1)

    def caja(self, c, t, mat, bisel=0.3, giro=None):
        c, m = Vector(c), giro or Matrix.Identity(3)
        v = [self.bm.verts.new(c + m @ Vector((sx * t[0] / 2, sy * t[1] / 2, sz * t[2] / 2)))
             for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        fs = [self._cara([v[i] for i in q], mat) for q in
              ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
        self._cerrar(fs)
        if bisel:
            self._bisel(v, bisel)
        return self

    def entre(self, a, b, mat, bisel=0.3):
        """Caja entre dos esquinas."""
        a, b = Vector(a), Vector(b)
        return self.caja((a + b) / 2, [abs(k) for k in (b - a)], mat, bisel)

    def torno(self, perfil, mat, eje=Z, o=(0, 0, 0), seg=16, aro=False, fase=0.5):
        """Revoluciona [(radio, altura), ...] alrededor de `eje`. aro=True cierra el perfil."""
        m, o = marco(eje), Vector(o)
        filas = []
        for r, h in perfil:
            if r < 1e-6:
                filas.append([self.bm.verts.new(o + m @ Vector((0, 0, h)))])
            else:
                filas.append([self.bm.verts.new(o + m @ Vector((
                    r * math.cos(2 * math.pi * (k + fase) / seg),
                    r * math.sin(2 * math.pi * (k + fase) / seg), h))) for k in range(seg)])
        n = len(filas)
        fs = []
        for i in range(n if aro else n - 1):
            a, b = filas[i], filas[(i + 1) % n]
            mt = mat[i] if isinstance(mat, (list, tuple)) else mat
            for k in range(seg):
                q = (k + 1) % seg
                if len(a) == 1 and len(b) == 1:
                    continue
                if len(a) == 1:
                    fs.append(self._cara([a[0], b[k], b[q]], mt))
                elif len(b) == 1:
                    fs.append(self._cara([a[k], a[q], b[0]], mt))
                else:
                    fs.append(self._cara([a[k], a[q], b[q], b[k]], mt))
        if not aro:
            mp, mu = (mat[0], mat[-1]) if isinstance(mat, (list, tuple)) else (mat, mat)
            if len(filas[0]) > 1:
                fs.append(self._cara(filas[0], mp))
            if len(filas[-1]) > 1:
                fs.append(self._cara(filas[-1], mu))
        self._cerrar(fs)
        return self

    def cil(self, a, b, r, mat, seg=16, bisel=0.0, fase=0.5):
        a, b = Vector(a), Vector(b)
        l = (b - a).length
        p = ([(r - bisel, 0), (r, bisel), (r, l - bisel), (r - bisel, l)] if bisel else [(r, 0), (r, l)])
        return self.torno(p, mat, b - a, a, seg, fase=fase)

    def prisma(self, pts, x0, x1, mat, bisel=0.0, mat_tapas=None):
        """Extruye a lo largo de X un contorno [(y, z), ...]."""
        a = [self.bm.verts.new((x0, p[0], p[1])) for p in pts]
        b = [self.bm.verts.new((x1, p[0], p[1])) for p in pts]
        n = len(pts)
        fa, fb = self._cara(a, mat_tapas or mat), self._cara(b, mat_tapas or mat)
        fs = [fa, fb] + [self._cara([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]], mat) for i in range(n)]
        self._cerrar(fs)
        if bisel:
            self._bisel(None, bisel, list(fa.edges) + list(fb.edges))
        return self

    def tubo(self, pts, r, mat, seg=12, boca=False):
        """Tubo por una linea de puntos. `r` puede ser una lista. boca=True deja el final hueco."""
        pts = [Vector(p) for p in pts]
        n = len(pts)
        rs = list(r) if isinstance(r, (list, tuple)) else [r] * n
        tg = [(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized() for i in range(n)]
        u = tg[0].orthogonal().normalized()
        filas = []
        for i in range(n):
            if i:
                u = tg[i - 1].rotation_difference(tg[i]) @ u
            w = tg[i].cross(u)
            filas.append([self.bm.verts.new(pts[i] + rs[i] * (math.cos(t) * u + math.sin(t) * w))
                          for t in (2 * math.pi * k / seg for k in range(seg))])
        fs = [self._cara([a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]], mat)
              for a, b in zip(filas, filas[1:]) for k in range(seg)]
        fs.append(self._cara(filas[0], mat))
        if boca:
            p, t = pts[-1], tg[-1]
            g1 = [self.bm.verts.new(p + (v.co - p) * 0.82) for v in filas[-1]]
            g2 = [self.bm.verts.new(v.co - t * rs[-1] * 0.8) for v in g1]
            for a, b, mt in ((filas[-1], g1, mat), (g1, g2, "negro")):
                fs += [self._cara([a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]], mt) for k in range(seg)]
            fs.append(self._cara(g2, "negro"))
        else:
            fs.append(self._cara(filas[-1], mat))
        self._cerrar(fs)
        return self

    def tornillo(self, p, eje=Z, r=0.75, h=0.8, mat="naranja"):
        """Tornillo hexagonal sobredimensionado: la firma visual del juego (32 triangulos)."""
        self.torno([(r, -0.15), (r, h * 0.65), (r * 0.72, h)], mat, eje, p, 6, fase=0)
        return self

    def sumar(self, otra, m=None):
        me = bpy.data.meshes.new("t")
        otra.bm.to_mesh(me)
        if m:
            me.transform(m)
        self.bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        return self

    def restar(self, cortador):
        """Booleana exacta. Las caras nuevas toman el color del cortador."""
        obs = []
        for p in (self, cortador):
            me = bpy.data.meshes.new("t")
            p.bm.to_mesh(me)
            for n in PALETA:
                me.materials.append(material_tecnico(n))
            o = bpy.data.objects.new("t", me)
            bpy.context.scene.collection.objects.link(o)
            obs.append(o)
        md = obs[0].modifiers.new("b", "BOOLEAN")
        md.operation, md.solver, md.object, md.material_mode = "DIFFERENCE", "EXACT", obs[1], "TRANSFER"
        md.use_self = True  # las piezas llevan nervios solapados
        ev = obs[0].evaluated_get(bpy.context.evaluated_depsgraph_get())
        me = bpy.data.meshes.new_from_object(ev)
        # new_from_object puede reordenar materiales: se traduce por nombre
        orden = [INDICE[m.name[2:]] if m else 0 for m in me.materials]
        self.bm.clear()
        self.bm.from_mesh(me)
        for f in self.bm.faces:
            f.material_index = orden[f.material_index]
        for o in obs:
            d = o.data
            bpy.data.objects.remove(o)
            bpy.data.meshes.remove(d)
        bpy.data.meshes.remove(me)
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=0.001)
        bmesh.ops.dissolve_degenerate(self.bm, dist=0.001, edges=self.bm.edges)
        return self


def material_tecnico(n):
    return bpy.data.materials.get("t_" + n) or bpy.data.materials.new("t_" + n)


def codos(pts, radio, pasos=3):
    """Redondea las esquinas de una linea de puntos."""
    pts = [Vector(p) for p in pts]
    sal = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        u, w = (a - b), (c - b)
        d = min(radio, u.length * 0.49, w.length * 0.49)
        p0, p2 = b + u.normalized() * d, b + w.normalized() * d
        for k in range(pasos + 1):
            t = k / pasos
            sal.append((1 - t) ** 2 * p0 + 2 * t * (1 - t) * b + t * t * p2)
    sal.append(pts[-1])
    limpio = [sal[0]]
    for p in sal[1:]:
        if (p - limpio[-1]).length > 0.05:
            limpio.append(p)
    return limpio


def arco(cy, cz, r, g0, g1, n):
    return [(cy + r * math.cos(math.radians(g0 + (g1 - g0) * i / n)),
             cz + r * math.sin(math.radians(g0 + (g1 - g0) * i / n))) for i in range(n + 1)]


def engranaje(r, raiz, dientes):
    pts = []
    for k in range(dientes):
        for f, rr in ((-0.24, r), (0.24, r), (0.5, raiz)):
            a = 2 * math.pi * (k + f) / dientes
            pts.append((rr * math.cos(a), rr * math.sin(a)))
    return pts


def girar(pts, grados, cy=0, cz=0):
    c, s = math.cos(math.radians(grados)), math.sin(math.radians(grados))
    return [(cy + c * y - s * z, cz + s * y + c * z) for y, z in pts]


# ------------------------------------------------------------------ piezas comunes
def corte():
    return Pz().entre((-40, -40, -20), (CORTE_X, CORTE_Y, 60), "naranja", 0)


def bloque():
    b = Pz()
    b.prisma([(6.6, Z_CUBIERTA), (6.6, 9.6), (10.4, 6.4), (10.4, Z_FALDA),
              (-10.4, Z_FALDA), (-10.4, 6.4), (-6.6, 9.6), (-6.6, Z_CUBIERTA)],
             -X_BLOQUE, X_BLOQUE, "crema", 0.5)
    hueco = [(9.6, -9), (9.6, 5.8), (6.2, 8.7), (-6.2, 8.7), (-9.6, 5.8), (-9.6, -9)]
    for x in CIL_X:
        b.restar(Pz().prisma(hueco, x - 4.1, x + 4.1, "acero_osc"))
        b.restar(Pz().cil((x, 0, 6), (x, 0, 30), R_CAMISA, "acero_osc", 24))
    b.restar(Pz().cil((-40, 0, 0), (40, 0, 0), R_BANCADA + 0.06, "acero", 18))
    # exterior: pestanas, nervios, tapones y tomas
    e = Pz()
    for s in (-1, 1):
        e.entre((-X_BLOQUE - 0.4, s * 6.2, 21.2), (X_BLOQUE + 0.4, s * 7.2, 22.9), "crema", 0.35)
        e.entre((-X_BLOQUE - 0.3, s * 10.0, -2.95), (X_BLOQUE + 0.3, s * 11.6, -1.2), "crema", 0.35)
        for x in BANCADA_X:
            e.entre((x - 0.8, s * 6.3, 8.5), (x + 0.8, s * 7.6, 21.5), "crema", 0.35)
            e.entre((x - 0.8, s * 9.8, -1.5), (x + 0.8, s * 11.2, 5.6), "crema", 0.35)
        for x in CIL_X:
            e.torno([(2.0, 0), (2.0, 0.55), (1.5, 0.55), (1.3, 0.25)], "acero", s * Y, (x, s * 6.5, 15.5), 10)
        for x in (-21.2, -7.0, 7.0, 21.2):
            e.tornillo((x, s * 11.0, -1.2), Z, 0.7)
    for y in (-8.6, 8.6):
        e.tornillo((X_BLOQUE, y, 3.5), X, 0.8)
    b.sumar(e)
    b.restar(corte())
    # camisas
    for x in CIL_X:
        c = Pz().torno([(R_CAMISA + 0.03, 8.8), (R_CAMISA + 0.03, 22.95), (R_CIL, 22.95), (R_CIL, 8.8)],
                       ["acero_osc", "acero", "acero", "acero"], Z, (x, 0, 0), 24, aro=True)
        if x < CORTE_X:
            c.restar(corte())
        b.sumar(c)
    b.cil(TOMA_BAJA - 0.3 * Y, TOMA_BAJA + 1.8 * Y, 1.25, "aluminio", 10)
    return b


def carter():
    b = Pz()
    p = [(11.6, -3.05), (11.6, -4.4), (10.2, -4.7), (8.6, -11.0), (7.6, -12.0),
         (-7.6, -12.0), (-8.6, -11.0), (-10.2, -4.7), (-11.6, -4.4), (-11.6, -3.05)]
    b.prisma(p, -X_BLOQUE, X_BLOQUE, "crema", 0.5)
    b.restar(Pz().prisma([(9.4, -2), (9.4, -4.9), (7.9, -10.8), (7.3, -11.3),
                          (-7.3, -11.3), (-7.9, -10.8), (-9.4, -4.9), (-9.4, -2)], -21.8, 21.8, "acero_osc"))
    b.restar(Pz().prisma(arco(0, 0, 2.9, 0, 360, 14)[:-1], -40, 40, "acero_osc"))
    b.prisma([(7.8, -11.2), (8.15, -10.0), (-8.15, -10.0), (-7.8, -11.2)], -21.7, 21.7, "aceite")
    b.restar(corte())
    for x in (-18, -6, 6, 18):
        b.prisma([(9.9, -4.3), (11.1, -4.3), (9.6, -11.0), (8.3, -11.4)], x - 0.6, x + 0.6, "crema", 0.2)
    # puentes de bancada unidos a la pared trasera: sujetan el ciguenal y bajan con el carter
    for x in BANCADA_X:
        b.entre((x - 1.15, -4.2 if x < CORTE_X + 1 else -9.6, -5.0), (x + 1.15, 9.7, -2.9), "acero_osc", 0.35)
    b.tornillo((18.5, 0, -12.0), -Z, 1.0, 0.7)
    return b


def distribucion():
    """Correa: envolvente de la polea del ciguenal y las dos de levas."""
    cs = [(0, 0, R_PIN_CIG), (EJE_LEVA.y, EJE_LEVA.z, R_PIN_LEVA), (-EJE_LEVA.y, EJE_LEVA.z, R_PIN_LEVA)]
    pts = []
    for y, z, r in cs:
        for k in range(28):
            a = 2 * math.pi * k / 28
            pts.append((y + r * math.cos(a), z + r * math.sin(a), math.cos(a), math.sin(a)))
    pts.sort()

    def media(ps):
        h = []
        for p in ps:
            while len(h) > 1 and ((h[-1][0] - h[-2][0]) * (p[1] - h[-2][1])
                                  - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0])) <= 1e-9:
                h.pop()
            h.append(p)
        return h[:-1]

    env = media(pts) + media(pts[::-1])
    b = Pz()
    filas = []
    for y, z, ny, nz in env:
        filas.append([b.bm.verts.new((X_CORREA + dx, y + d * ny, z + d * nz))
                      for dx, d in ((-0.95, 0.05), (-0.95, 0.6), (0.95, 0.6), (0.95, 0.05))])
    n = len(filas)
    fs = [b._cara([filas[i][k], filas[i][(k + 1) % 4], filas[(i + 1) % n][(k + 1) % 4], filas[(i + 1) % n][k]], "goma")
          for i in range(n) for k in range(4)]
    b._cerrar(fs)
    return b


# ------------------------------------------------------------------ centro
def ciguenal(v):
    b = Pz()
    r = MEDIA_CARRERA[v]
    col, osc = VAR[v] or ("acero_osc", "acero_osc")
    # contrapesos: serie media luna, A hacha ancha y profunda, B disco pequeno
    if v == "serie":
        bajo = [(-3.0, -0.4)] + arco(0, 0, 5.9, 205, 335, 8) + [(3.0, -0.4)]
    elif v == "a":
        bajo = [(-2.9, 0.6), (-6.5, -0.6)] + arco(0, 0, 6.75, 192, 348, 8) + [(6.5, -0.6), (2.9, 0.6)]
    else:
        bajo = [(-3.0, 0.6)] + arco(0, 0, 4.1, 180, 360, 8) + [(3.0, 0.6)]
    contorno = arco(0, r, 3.2, 0, 180, 6) + bajo
    for x, s in zip(CIL_X, SENTIDO):
        pts = contorno if s > 0 else girar(contorno, 180)
        for d in (-1, 1):
            x0, x1 = sorted((x + d * 2.2, x + d * 3.75))
            b.prisma(pts, x0, x1, col, 0.3)
        b.cil((x - 2.3, 0, s * r), (x + 2.3, 0, s * r), R_MUNEQ, "acero", 16)
    for x in BANCADA_X:
        largo = 1.6
        b.cil((x - largo, 0, 0), (x + largo, 0, 0), R_BANCADA, "acero", 18)
    b.cil((-29, 0, 0), (-22, 0, 0), 1.7, "acero", 12)
    b.prisma(engranaje(R_PIN_CIG, 2.2, 10), X_CORREA - 1.1, X_CORREA + 1.1, "acero_osc")
    ext = 4.9 if v == "a" else 4.3
    b.torno([(ext - 0.6, 0), (ext, 0.4), (ext, 0.9), (ext - 0.9, 1.5), (ext, 2.1), (ext, 2.6), (ext - 0.6, 3.0), (2.4, 3.0),
             (2.2, 2.6), (0, 2.6)], ["grafito"] * 6 + [col, osc, osc], -X, (-27.4, 0, 0), 16)
    b.tornillo((-30.0, 0, 0), -X, 1.5, 1.1)
    b.torno([(3.0, 0), (3.6, 0.3), (3.6, 1.6)], "acero", X, (22.8, 0, 0), 18)
    return b


def piston(v):
    """Origen: centro del bulon."""
    b = Pz()
    R, h = R_PISTON, ALTO_PISTON
    col = VAR[v][0] if VAR[v] else "aluminio"
    falda = {"serie": -2.2, "a": -1.2, "b": -2.55}[v]
    p = [(3.5, 0.9), (3.5, falda), (R, falda), (R, 1.0)]
    m = ["acero_osc", "aluminio", "aluminio"]
    ranuras = [1.0, 1.75, 2.5] if v != "b" else [0.4, 1.4, 2.4]
    alto = 0.32 if v != "b" else 0.55
    for z in ranuras[1:]:
        p += [(R, z), (R - 0.35, z), (R - 0.35, z + alto), (R, z + alto)]
        m += ["aluminio", "negro", "negro", "negro"]
    m[-1] = "negro"
    if v == "a":      # cupula alta
        p += [(R, h - 0.15), (R - 0.35, h), (3.3, h + 0.25), (2.5, h + 0.95), (0, h + 1.1)]
        m += [col] * 5
    elif v == "b":    # cuenco hondo
        p += [(R, h - 0.15), (R - 0.15, h), (3.2, h), (2.6, h - 1.1), (0, h - 1.3)]
        m += [col, col, col, "amar_osc", "amar_osc"]
    else:
        p += [(R, h - 0.2), (R - 0.2, h), (2.2, h), (2.0, h - 0.2), (0, h - 0.2)]
        m += ["aluminio"] * 3 + ["acero_osc"] * 2
    b.torno([(0, 0.9)] + p, ["acero_osc"] + m, Z, (0, 0, 0), 18)
    b.cil((-3.4, 0, 0), (3.4, 0, 0), 1.0, "acero", 10)
    return b


def biela():
    """Origen: centro de la munequilla. Comun a las tres variantes de piston."""
    b = Pz()
    b.torno([(2.55, -1.6), (3.45, -1.6), (3.45, 1.6), (2.55, 1.6)],
            "acero_osc", X, (0, 0, 0), 14, aro=True)
    b.torno([(1.08, -1.3), (1.75, -1.3), (1.75, 1.3), (1.08, 1.3)], "acero_osc", X, (0, 0, BIELA), 10, aro=True)
    for s in (-1, 1):   # perfil en I
        a, c = Vector((0, s * 1.55, 2.9)), Vector((0, s * 1.05, BIELA - 1.3))
        b.caja((a + c) / 2, (2.0, 0.55, (c - a).length), "acero", 0,
               Matrix.Rotation(-math.atan2((c - a).y, (c - a).z), 3, "X"))
    b.entre((-0.4, -1.3, 3.0), (0.4, 1.3, BIELA - 1.3), "acero_osc", 0)
    for s in (-1, 1):
        b.entre((-1.2, s * 2.7, -1.5), (1.2, s * 3.95, 1.3), "acero_osc", 0.25)
        b.tornillo((0, s * 3.25, -1.5), -Z, 0.6, 0.6)
    return b


def volante(v):
    """Origen: centro del plato del ciguenal."""
    b = Pz()
    o = MONTA["volante"]
    R = 12.4
    if v == "a":      # aro fino con radios
        b.prisma(engranaje(R, R - 0.7, 30), o.x + 0.5, o.x + 1.6, "acero_osc")
        b.restar(Pz().cil((o.x - 3, 0, 0), (o.x + 5, 0, 0), 9.9, "azul_osc", 36))
        b.torno([(5.0, 0), (5.0, 1.2), (4.4, 1.8), (0, 1.8)], "azul", X, o, 24)
        for k in range(6):
            a = math.radians(60 * k + 30)
            b.caja(o + Vector((1.05, 7.3 * math.cos(a), 7.3 * math.sin(a))), (1.0, 6.4, 1.9), "azul", 0.25,
                   Matrix.Rotation(a, 3, "X"))
    else:
        g = 2.2 if v == "serie" else 5.2
        b.prisma(engranaje(R, R - 0.7, 30), o.x + 0.3, o.x + 1.5, "acero_osc")
        if v == "serie":
            b.torno([(0, 0), (11.2, 0), (11.5, 0.3), (11.5, g - 0.3), (11.2, g), (7.6, g), (7.0, g - 0.6), (0, g - 0.6)],
                    ["acero"] * 5 + ["acero_osc", "aluminio"], X, o, 30)
        else:
            b.torno([(0, 0), (11.4, 0), (11.4, 1.6), (12.4, 1.9), (12.4, g - 0.5), (11.8, g), (8.2, g), (6.6, g - 3.6), (0, g - 3.6)],
                    ["amar_osc", "amar_osc", "amarillo", "amarillo", "amarillo", "amarillo", "amar_osc", "acero_osc"], X, o, 30)
    h = {"serie": 1.6, "a": 1.8, "b": 1.6}[v]
    for k in range(6):
        a = math.radians(60 * k)
        b.tornillo(o + Vector((h, 3.1 * math.cos(a), 3.1 * math.sin(a))), X, 0.85, 0.8)
    return b


# ------------------------------------------------------------------ arriba
def culata(v):
    b = Pz()
    col, osc = VAR[v] or ("aluminio", "aluminio")
    ang = {"serie": Y_BRIDA, "a": Y_BRIDA, "b": 5.6}[v]
    b.entre((-22.4, -ang, Z_CULATA0), (22.4, ang, Z_CULATA1), "aluminio" if v != "b" else "aluminio", 0.6)
    for x in CIL_X:   # camara de combustion, pozo de bujia y conductos
        b.restar(Pz().torno([(4.2, -1), (4.2, 0.86), (0.05, 1.9)], "acero_osc", Z, (x, 0, Z_CULATA0), 16))
        b.restar(Pz().cil((x, 0, 28.2), (x, 0, 33), 1.75, "acero_osc", 14))
        if v != "b":
            for s, z in ((-1, Z_ADM), (1, Z_ESC)):
                b.restar(Pz().cil((x, s * 5.4, z), (x, s * 9, z), 1.45, "negro", 12))
    if v == "b":      # cuerpo estrecho con cuellos sueltos
        for s in (-1, 1):
            b.entre((-22.4, s * 5.2, Z_CULATA0), (22.4, s * 7.2, 24.6), "aluminio", 0.3)
            for x in CIL_X:
                z = Z_ADM if s < 0 else Z_ESC
                b.torno([(2.3, 0), (1.9, 0.9), (2.2, 2.2), (1.45, 2.2), (1.45, 0.8), (0, 0.8)],
                        [col, col, col, "negro", "negro"], s * Y, (x, s * (Y_BRIDA - 2.2), z), 10)
    if v == "a":      # hombros anchos con aletas
        for s in (-1, 1):
            for z in (30.25, 31.45):
                b.entre((-17.8, s * 7.2, z - 0.35), (22.4, s * 10.6, z + 0.35), "azul", 0.25)
            for x in (-10.6, 0, 10.6):
                b.entre((x - 0.5, s * 7.2, 30.0), (x + 0.5, s * 10.1, 31.6), "azul_osc", 0)
    # junta
    j = Pz().entre((-22.6, -7.4, Z_CUBIERTA + 0.02), (22.6, 7.4, Z_CULATA0 + 0.05), "cobre", 0)
    for x in CIL_X:
        j.restar(Pz().cil((x, 0, 20), (x, 0, 25), 4.5, "cobre", 12))
    b.sumar(j)
    # torres y sombreretes de los arboles de levas
    zc, yc = EJE_LEVA.z, EJE_LEVA.y
    g = {"serie": 1.1, "a": 1.2, "b": 0.75}[v]
    for x in BANCADA_X:
        x += -0.1 * (x > 20) + 0.1 * (x < -20)
        for s in (-1, 1):
            base = [(s * 2.9, 30.8), (s * 3.3, zc), (s * (2 * yc - 3.3), zc), (s * min(ang, 7.55), 30.8)]
            b.prisma(base, x - g, x + g, "aluminio", 0.25)
            if v != "a":
                alto = 2.2 if v == "serie" else 1.7
                tapa = [(s * 3.3, zc + 0.05), (s * 3.3, zc + 0.9), (s * (yc - 1.2), zc + alto), (s * (yc + 1.2), zc + alto),
                        (s * (2 * yc - 3.3), zc + 0.9), (s * (2 * yc - 3.3), zc + 0.05)]
                b.prisma(tapa, x - g, x + g, "acero_osc" if v == "serie" else col, 0.2)
                b.tornillo((x, s * yc, zc + alto), Z, 0.8, 0.8)
        if v == "a":  # puente alto de lado a lado
            e = 2 * yc - 3.0
            p = [(e, zc + 0.05), (e, zc + 1.6), (e - 1.9, zc + 3.2), (-e + 1.9, zc + 3.2), (-e, zc + 1.6), (-e, zc + 0.05),
                 (-3.0, zc + 0.05), (-2.0, zc + 1.7), (2.0, zc + 1.7), (3.0, zc + 0.05)]
            b.prisma(p, x - g, x + g, "azul", 0.25)
            for s in (-1, 1):
                b.tornillo((x, s * yc, zc + 3.2), Z, 0.9, 0.8)
    b.cil(TOMA_ALTA - (2.4 if v == "b" else 0.3) * Y, TOMA_ALTA + 1.8 * Y, 1.25, "aluminio", 10)
    return b


def valvula():
    """Origen: centro del plato; el eje de la valvula es +Z local."""
    b = Pz()
    b.torno([(0, 0), (1.35, 0), (1.5, 0.15), (1.5, 0.35), (0.4, 1.2)], "acero", Z, (0, 0, 0), 10)
    b.cil((0, 0, 1.0), (0, 0, 6.6), 0.42, "acero", 5)
    p = [(1.0, 6.3)]
    for k in range(3):
        z = 6.7 + k * 1.2
        p += [(1.35, z), (1.0, z + 0.6)]
    b.torno(p, "cobre", Z, (0, 0, 0), 8)
    b.torno([(1.2, 10.05), (1.5, 10.2), (1.5, LARGO_VALV)], "acero", Z, (0, 0, 0), 10)
    return b


def angulo_lobulo(cil, adm):
    """Giro (grados) del pico de la leva respecto a la valvula, en reposo."""
    return -(((ENCENDIDO[cil] + (PICO_ADM if adm else PICO_ESC)) % 720) / 2)


def radio_leva(v, grados):
    alz, sem = LEVAS[v]
    g = (grados + 180) % 360 - 180
    return R_BASE_LEVA + (alz * math.cos(math.pi / 2 * g / sem) ** 2 if abs(g) < sem else 0)


def alzada(v, cil, adm, cig=0.0):
    """Cuanto baja la valvula con el ciguenal girado `cig` grados (taque plano)."""
    psi = angulo_lobulo(cil, adm) + cig / 2
    return max(radio_leva(v, g - psi) * math.cos(math.radians(g)) for g in range(-88, 89, 2)) - R_BASE_LEVA + 0.02


def dir_valvula(adm):
    return Vector((0, (-1 if adm else 1) * math.sin(INCL), math.cos(INCL)))


def eje_leva(adm):
    return Vector((0, -EJE_LEVA.y if adm else EJE_LEVA.y, EJE_LEVA.z))


def leva(v, adm):
    """Origen: eje del arbol en el plano de la correa."""
    b = Pz()
    o = eje_leva(adm)
    col, osc = VAR[v] or ("acero", "acero_osc")
    b.cil((X_CORREA - 1.4, o.y, o.z), (22.6, o.y, o.z), 1.15, "acero", 10)
    base = math.degrees(math.atan2(-dir_valvula(adm).z, -dir_valvula(adm).y))
    for c, x in enumerate(CIL_X):
        psi = angulo_lobulo(c, adm)
        pts = []
        for k in range(18):
            # mas puntos alrededor del pico
            t = -1 + 2 * k / 18
            g = 180 * (0.55 * t + 0.45 * t ** 3)
            a = math.radians(base + psi + g)
            pts.append((o.y + radio_leva(v, g) * math.cos(a), o.z + radio_leva(v, g) * math.sin(a)))
        b.prisma(pts, x - 1.45, x + 1.45, col, 0, "acero" if v != "serie" else None)
    # polea
    x0, x1 = X_CORREA - 1.05, X_CORREA + 1.05
    dientes = [(o.y + y, o.z + z) for y, z in engranaje(R_PIN_LEVA, 4.75, 20)]
    b.prisma(dientes, x0, x1, "acero_osc" if v == "serie" else osc)
    if v == "b":      # polea aligerada con radios
        b.restar(Pz().cil((x0 - 1, o.y, o.z), (x1 + 1, o.y, o.z), 4.0, osc, 20))
        b.cil((x0, o.y, o.z), (x1, o.y, o.z), 1.8, col, 12)
        for k in range(5):
            a = math.radians(72 * k + 90)
            b.caja((X_CORREA, o.y + 2.9 * math.cos(a), o.z + 2.9 * math.sin(a)), (1.3, 2.8, 1.0), col, 0,
                   Matrix.Rotation(a, 3, "X"))
    else:
        r = 3.6 if v == "serie" else 4.1
        b.torno([(r, 0), (r, 0.25), (r - 0.5, 0.5), (0, 0.5)], col, -X, (x0, o.y, o.z), 18)
    b.tornillo((x0 - (0.1 if v == "b" else 0.45), o.y, o.z), -X, 1.1, 0.9)
    return b


def bujia(v):
    """Origen: asiento de la bujia en el fondo del pozo; eje +Z."""
    b = Pz()
    z = MONTA["bujia_z"]
    b.torno([(0, -3.5), (0.55, -3.5), (0.62, -3.3), (0.62, 0), (1.05, 0), (1.05, 0.25)], "acero", Z, (0, 0, z), 10)
    b.entre((0.1, -0.16, z - 4.0), (0.6, 0.16, z - 3.4), "cobre", 0)
    b.torno([(1.45, 0.15), (1.45, 2.6), (1.05, 3.0)], "acero", Z, (0, 0, z), 6)
    if v == "serie":
        b.torno([(1.0, 2.9), (1.0, 9.8), (0.6, 10.6), (0.55, 12.4), (0, 12.4)],
                ["ceramica"] * 2 + ["cobre"] * 2, Z, (0, 0, z), 10)
    elif v == "a":    # fria: corta y con aletas que evacuan calor
        p, m = [(1.05, 2.9)], []
        for k in range(3):
            h = 4.6 + 1.7 * k
            p += [(1.05, h), (2.0, h), (2.0, h + 0.8), (1.05, h + 0.8)]
            m += ["ceramica", "azul", "azul", "azul"]
        b.torno(p + [(1.0, 9.6), (0.6, 9.8), (0.6, 10.8), (0, 10.8)], m + ["ceramica", "ceramica", "cobre", "cobre"], Z, (0, 0, z), 9)
    else:             # caliente: aislador largo y fino
        b.torno([(1.2, 2.9), (1.2, 5.4), (0.65, 6.2), (0.55, 14.6), (1.05, 14.6), (1.05, 16.4), (0.6, 17.0), (0, 17.0)],
                ["amarillo", "amarillo", "ceramica", "amarillo", "amarillo", "amarillo", "amarillo"], Z, (0, 0, z), 10)
    return b


# ------------------------------------------------------------------ exterior
def bridas(b, s, z, mat, alto=4.2):
    for x in CIL_X:
        b.entre((x - 3.5, s * (Y_BRIDA + 0.02), z - alto / 2), (x + 3.5, s * (Y_BRIDA + 1.0), z + alto / 2), mat, 0.3)
        for d in (-1, 1):
            b.tornillo((x + d * 2.75, s * (Y_BRIDA + 1.0), z - d * s * 1.2), s * Y, 0.65, 0.7)


def admision(v):
    b = Pz()
    m = MONTA["filtro"]
    y0 = -(Y_BRIDA + 0.6)
    col, osc = VAR[v] or ("aluminio", "acero_osc")
    bridas(b, -1, Z_ADM, "aluminio")
    if v == "serie":
        for x in CIL_X:
            b.tubo(codos([(x, y0, Z_ADM), (x, -12.0, Z_ADM), (x, -16.5, m.z)], 3), 1.85, "aluminio")
        b.torno([(2.2, 0), (3.4, 1.4), (3.4, 37.6), (2.6, 39.5), (2.6, 40.5)], "aluminio", X, (-20, m.y, m.z), 16)
        for x in BANCADA_X[:-1] + [18.2]:    # aros de refuerzo
            x += 2.0 * (x < -20)
            b.torno([(3.3, -0.75), (3.85, -0.45), (3.85, 0.45), (3.3, 0.75)], "acero_osc", X, (x, m.y, m.z), 16)
        for x in CIL_X:
            b.tornillo((x, m.y, m.z + 3.3), Z, 0.9, 0.9)
    elif v == "a":    # tubos largos que suben en arco sobre el motor
        for x in CIL_X:
            b.tubo(codos([(x, y0, Z_ADM), (x, -17.5, Z_ADM - 0.5), (x, -21.5, 38), (x, -18, 48.5), (x, -8, 48.5)], 6, 2), 1.65, "azul", 10)
        b.torno([(1.6, 0), (2.9, 1.3), (2.9, 37.7), (1.6, 39)], "aluminio", X, (-19.5, -8.0, 48.5), 16)
        b.tubo(codos([(17.0, -8, 48.5), (22.6, -8, 48.5), (20.3, m.y, m.z), (24, m.y, m.z)][0:1]
                     + [(20.6, -8.0, 48.5), (20.6, m.y, m.z), (23.4, m.y, m.z)], 2.6), 2.1, "azul_osc")
    else:             # caja grande pegada, conductos cortos
        for x in CIL_X:
            b.tubo([(x, y0, Z_ADM), (x, -8.8, Z_ADM), (x, -12.0, 29.3)], [2.0, 2.4, 2.5], "aluminio")
        b.prisma([(-10.8, 26.6), (-10.8, 33.6), (-13.4, 36.4), (-19.6, 36.4), (-21.6, 33.8), (-21.6, 28.4), (-19.4, 26.0)],
                 -20.5, 20.8, "amarillo", 0.7)
        for x in CIL_X:
            b.torno([(2.7, 0), (2.7, 0.5), (2.1, 0.5), (1.5, 0.1), (0, 0.1)], "amar_osc", Z, (x, -16.5, 36.3), 14)
        b.cil((20.5, m.y, m.z), (22.6, m.y, m.z), 2.6, "aluminio", 16)
    # cuerpo de mariposa, igual en las tres
    b.torno([(2.4, 0), (3.1, 0.3), (3.1, 1.9)], "acero_osc", X, (22.0, m.y, m.z), 16)
    b.caja((22.9, m.y - 3.4, m.z), (1.6, 1.4, 2.2), "grafito", 0.2)
    b.tornillo((22.9, m.y, m.z + 3.0), Z, 0.6, 0.6)
    return b


def filtro(v):
    """Origen: boca de la mariposa; crece hacia +X."""
    b = Pz()
    o = MONTA["filtro"]
    b.torno([(2.5, 0), (2.9, 0.2), (2.9, 1.8), (2.5, 2.0)], "goma", X, o + 0.02 * X, 16)
    if v == "serie":  # caja con tapa
        c = o + Vector((9.0, 0, 0.6))
        b.caja(c - Vector((0, 0, 1.8)), (14.4, 13.0, 7.0), "grafito", 0.9)
        b.caja(c + Vector((0, 0, 3.3)), (14.8, 13.4, 3.2), "acero_osc", 0.8)
        for dx in (-4.4, 0, 4.4):
            b.entre(c + Vector((dx - 0.6, -5.2, 4.7)), c + Vector((dx + 0.6, 5.2, 5.4)), "grafito", 0.2)
        for dy in (-1, 1):
            for dx in (-5, 5):
                b.tornillo(c + Vector((dx, dy * 6.7, 2.6)), dy * Y, 0.7, 0.6)
    elif v == "a":    # cono directo, plisado y a la vista
        n = 18
        filas = []
        for r, h in ((5.6, 2.6), (4.0, 13.2)):
            filas.append([b.bm.verts.new(o + Vector((h, (r - (0.7 if k % 2 else 0)) * math.cos(math.pi * k / n),
                                                     (r - (0.7 if k % 2 else 0)) * math.sin(math.pi * k / n))))
                          for k in range(2 * n)])
        q = len(filas[0])
        fs = [b._cara([filas[0][k], filas[0][(k + 1) % q], filas[1][(k + 1) % q], filas[1][k]],
                      "azul") for k in range(q)]
        fs += [b._cara(filas[0], "azul_osc"), b._cara(filas[1], "azul_osc")]
        b._cerrar(fs)
        b.torno([(2.9, 1.2), (5.7, 1.8), (6.0, 2.2), (6.0, 3.0), (5.3, 3.3)], "grafito", X, o, 18)
        b.torno([(4.4, 12.7), (4.4, 13.6), (3.8, 14.2), (1.5, 14.2), (1.2, 13.7), (0, 13.7)], "aluminio", X, o, 16)
    else:             # toma elevada con sombrerete
        b.tubo(codos([o + 1.5 * X, o + 7.5 * X, o + Vector((7.5, 0, 27))], 4.5, 4), 2.6, "grafito", 14)
        c = o + 7.5 * X
        b.torno([(2.6, 23), (4.4, 24.5), (4.4, 28.0), (6.4, 28.0), (6.4, 28.8), (4.6, 30.8), (0, 31.4)],
                ["amar_osc", "negro", "amar_osc", "amarillo", "amarillo", "amarillo"], Z, c, 18)
        for z in (9, 17):
            b.torno([(2.7, z), (3.1, z + 0.2), (3.1, z + 1.2), (2.7, z + 1.4)], "amarillo", Z, c, 14)
    return b


def escape(v):
    b = Pz()
    y0 = Y_BRIDA + 0.6
    if v == "serie":  # colector de fundicion, corto y macizo
        bridas(b, 1, Z_ESC, "hierro")
        for x in CIL_X:
            b.tubo([(x, y0, Z_ESC), (x, 10.6, Z_ESC), (x * 0.93, 13.4, 24.2)], [1.9, 1.9, 2.3], "hierro")
        b.torno([(1.4, 0), (2.7, 1.2), (3.0, 9), (3.4, 16), (3.4, 21), (3.0, 28), (2.7, 35.8), (1.4, 37)], "hierro", X, (-18.5, 13.6, 23.6), 14)
        b.tubo(codos([(3, 13.6, 23), (3, 15.6, 10), (3, 15.6, -5), (33, 15.6, -5)], 6), 2.2, "acero_osc", 14, boca=True)
        b.torno([(3.3, 0), (3.6, 0.3), (3.6, 1.3), (3.3, 1.6)], "hierro", Vector((0, 0.15, -1)), (3, 14.4, 18.2), 14)
    elif v == "a":    # cuatro tubos largos e iguales y megafono
        bridas(b, 1, Z_ESC, "acero")
        for x, y, z in zip(CIL_X, (18.9, 15.6, 15.6, 18.9), (-1.65, -1.65, 1.65, 1.65)):
            b.tubo(codos([(x, y0, Z_ESC), (x + 0.5, y, Z_ESC - 1), (x + 5, y, z), (24.5, y, z), (28.5, 17.25 + (y - 17.25) * 0.35, z * 0.35)], 7, 3),
                   1.45, "aluminio", 10)
        b.torno([(3.3, 0), (3.3, 1.5), (2.3, 4.5), (2.3, 6.5), (4.6, 19), (4.9, 19), (4.9, 20), (4.1, 20), (3.4, 16), (0, 16)],
                ["acero", "acero", "azul", "azul", "azul_osc", "azul_osc", "azul_osc", "negro", "negro"], X, (24.6, 17.25, 0), 18)
    else:             # tubos finos a un silenciador gordo
        bridas(b, 1, Z_ESC, "amar_osc")
        for x, xf in zip(CIL_X, (-10.5, -3.5, 3.5, 10.5)):
            b.tubo(codos([(x, y0, Z_ESC), (x, 13.5, Z_ESC - 0.6), (xf, 17.0, 14)], 5), 1.25, "acero", 10)
        b.torno([(2.0, 0), (5.4, 1.6), (5.4, 6), (5.7, 6.2), (5.7, 7.4), (5.4, 7.6), (5.4, 21.4), (5.7, 21.6), (5.7, 22.8), (5.4, 23), (5.4, 27.4), (2.0, 29)],
                ["amar_osc", "amarillo", "amar_osc", "amar_osc", "amar_osc", "amarillo", "amar_osc", "amar_osc", "amar_osc", "amarillo", "amar_osc"],
                X, (-14.5, 17.2, 10.5), 18)
        b.tubo(codos([(13.5, 17.2, 10.5), (18.5, 17.2, 10.5), (21.5, 17.2, -5), (33, 17.2, -5)], 4), 1.4, "acero_osc", 12, boca=True)
    return b


def radiador(v):
    """Origen: centro de la cara delantera del nucleo."""
    b = Pz()
    o = MONTA["radiador"]
    w, h, t = {"serie": (36, 34, 4.0), "a": (50, 42, 5.0), "b": (26, 25, 3.0)}[v]
    fans = {"serie": [(0, 13.2)], "a": [(-11.8, 11.2), (11.8, 11.2)], "b": [(0, 9.4)]}[v]
    col, osc = VAR[v] or ("aluminio", "acero_osc")
    x0, zb, zt = o.x, o.z - h / 2, o.z + h / 2
    T = 3.4
    b.entre((x0 + 0.5, -w / 2 + 1, zb + T - 0.2), (x0 + t - 0.5, w / 2 - 1, zt - T + 0.2), "negro", 0)
    n = int((h - 2 * T) / 2.5)
    for i in range(n):
        z = zb + T + (i + 0.5) * (h - 2 * T) / n
        b.entre((x0 + 0.1, -w / 2 + 1, z - 0.55), (x0 + t - 0.1, w / 2 - 1, z + 0.55), "acero_osc", 0)
    for z in (zb, zt - T):
        b.entre((x0 - 0.3, -w / 2, z), (x0 + t + 0.3, w / 2, z + T), col, 0.6)
    for s in (-1, 1):
        b.entre((x0 - 0.1, s * (w / 2 - 1.2), zb + T - 0.3), (x0 + t + 0.1, s * w / 2, zt - T + 0.3), osc, 0)
        for z in (zb + T / 2, zt - T / 2):
            b.tornillo((x0 - 0.3, s * (w / 2 - 2), z), -X, 0.9, 0.7)
    b.torno([(1.5, 0), (1.5, 0.7), (1.9, 0.8), (1.9, 1.5), (0, 1.5)], "grafito", Z, (x0 + t / 2, -w / 4, zt - 0.1), 12)
    x1 = x0 + t - 0.3
    for y, R in fans:
        c = Vector((x1, y, o.z))
        b.torno([(R, 0), (R, 2.6), (R - 0.7, 2.6), (R - 0.7, 0)], "grafito", X, c, 20, aro=True)
        b.torno([(2.4, 0.4), (2.4, 2.4), (1.7, 3.0), (0, 3.0)], col if v != "serie" else "grafito", X, c, 12)
        for k in range(6):
            a = math.radians(60 * k)
            L = R - 2.8
            g = Matrix.Rotation(a, 3, "X") @ Matrix.Rotation(math.radians(28), 3, "Y")
            b.caja(c + Vector((1.5, (1.9 + L / 2) * math.cos(a), (1.9 + L / 2) * math.sin(a))), (0.35, L, 3.0), "acero", 0, g)
    # manguitos: siempre terminan en las mismas tomas del motor
    yr = w / 2 - 4
    for toma, z in ((TOMA_ALTA, zt - T / 2), (TOMA_BAJA, zb + T / 2)):
        p = toma + 0.5 * Y
        b.tubo(codos([p, (p.x, 13.6, p.z), (-33.5, max(yr, 12.0) if v != "b" else 11.0, z), (-36.5, yr, z), (x0 + t, yr, z)], 4),
               1.55, "goma", 10)
        b.torno([(1.85, 0), (1.85, 0.7)], "naranja", Y, toma + 0.75 * Y, 10)
    return b


# ------------------------------------------------------------------ version de carrera
def carrera():
    """Un solo objeto para ver el motor a traves del capo."""
    b = Pz()
    b.prisma([(6.6, 23), (6.6, 9.6), (10.4, 6.4), (10.4, -4), (8, -12), (-8, -12), (-10.4, -4), (-10.4, 6.4), (-6.6, 9.6), (-6.6, 23)],
             -X_BLOQUE, X_BLOQUE, "crema", 0.6)
    b.entre((-22.4, -7.6, 23), (22.4, 7.6, 31), "aluminio", 0.6)
    for s in (-1, 1):
        y = s * EJE_LEVA.y
        b.cil((-22, y, 37), (22.4, y, 37), 2.3, "acero", 8)
        b.cil((X_CORREA - 1.1, y, 37), (X_CORREA + 1.1, y, 37), 4.4, "acero_osc", 10)
        for x in BANCADA_X:
            b.entre((x - 1.1, y - 2.2, 31), (x + 1.1, y + 2.2, 39), "acero_osc", 0)
            b.tornillo((x, y, 39), Z, 1.0, 0.9)
    b.prisma([(-3, -1), (-2, -2.8), (2, -2.8), (3, -1), (11, 35.5), (10.6, 39.5), (7.5, 42.5), (-7.5, 42.5), (-10.6, 39.5), (-11, 35.5)], X_CORREA - 0.8, X_CORREA + 0.8, "goma")
    b.cil((-30, 0, 0), (-27, 0, 0), 4.3, "grafito", 12)
    b.cil((24.4, 0, 0), (26.6, 0, 0), 12, "acero", 18)
    for x in CIL_X:
        b.tubo([(x, -7, Z_ADM), (x, -16.5, 31)], 1.9, "aluminio", 6)
        b.tubo([(x, 7, Z_ESC), (x, 13.6, 23.6)], 1.9, "hierro", 6)
        b.cil((x, 0, 31), (x, 0, 35.5), 0.9, "ceramica", 6)
    b.cil((-20, -17, 31), (24, -17, 31), 3.6, "aluminio", 10)
    b.caja((33, -17, 31.6), (14.4, 13, 10), "grafito", 0.9)
    b.cil((-18.5, 13.6, 23.6), (18.5, 13.6, 23.6), 3.0, "hierro", 8)
    b.tubo([(3, 13.6, 23), (3, 15.6, 8), (6, 15.6, -4), (33, 15.6, -5)], 2.2, "acero_osc", 8)
    b.entre((-42, -18, -8), (-38, 18, 26), "acero_osc", 0.6)
    b.cil((-38.2, 0, 9), (-35.5, 0, 9), 13, "grafito", 14)
    b.tubo([(-20.6, 7, 29), (-20.6, 13.6, 29), (-33, 14, 24), (-38, 14, 24)], 1.5, "goma", 6)
    return b


# ------------------------------------------------------------------ catalogo
def instancias(base, v, cig=0.0, vcig=None, vleva=None):
    """Lista de (posicion cm, giro en X en grados) para montar la pieza. `cig` gira el motor."""
    vcig, vleva = vcig or (v if v in VAR else "serie"), vleva or "serie"
    r = MEDIA_CARRERA[vcig]
    if base in ("pistones", "biela"):
        sal = []
        for x, s in zip(CIL_X, SENTIDO):
            a = math.radians(cig) + (0 if s > 0 else math.pi)
            y, z = -r * math.sin(a), r * math.cos(a)      # giro positivo alrededor de +X
            bulon = z + math.sqrt(BIELA ** 2 - y * y)
            if base == "pistones":
                sal.append((Vector((x, 0, bulon)), 0.0))
            else:
                sal.append((Vector((x, y, z)), math.degrees(math.asin(y / BIELA))))
        return sal
    if base == "valvula":
        sal = []
        for adm in (True, False):
            d = dir_valvula(adm)
            for c, x in enumerate(CIL_X):
                p = Vector((x, -ASIENTO.y if adm else ASIENTO.y, ASIENTO.z)) - d * alzada(vleva, c, adm, cig)
                sal.append((p, math.degrees(INCL) * (1 if adm else -1)))
        return sal
    if base == "bujias":
        return [(Vector((x, 0, MONTA["bujia_z"])), 0.0) for x in CIL_X]
    fijo = {
        "ciguenal": Vector((0, 0, 0)), "culata": Vector((0, 0, Z_CUBIERTA)), "volante": MONTA["volante"],
        "levas_adm": eje_leva(True) + Vector((X_CORREA, 0, 0)), "levas_esc": eje_leva(False) + Vector((X_CORREA, 0, 0)),
        "admision": MONTA["admision"], "filtro": MONTA["filtro"], "escape": MONTA["escape"], "radiador": MONTA["radiador"],
        "bloque": Vector((0, 0, 0)), "carter": Vector((0, 0, Z_FALDA)), "distribucion": Vector((X_CORREA, 0, 0)),
        "carrera": Vector((0, 0, 0)),
    }[base]
    giro = {"ciguenal": cig, "volante": cig, "levas_adm": cig / 2, "levas_esc": cig / 2}.get(base, 0.0)
    return [(fijo, giro)]


# base: (constructor, variantes, hueco del juego, grupo del despiece, vector de despiece en cm)
LOCALES = {"pistones", "biela", "valvula"}   # se modelan ya alrededor de su origen
CATALOGO = {
    "bloque":       (lambda v: bloque(), [None], None, "centro", (0, 0, 0)),
    "carter":       (lambda v: carter(), [None], None, "centro", (0, 0, -26)),
    "distribucion": (lambda v: distribucion(), [None], None, "exterior", (-20, 0, 0)),
    "ciguenal":     (ciguenal, "sab", "ciguenal", "centro", (0, 0, -13)),
    "pistones":     (piston, "sab", "pistones", "centro", (0, 0, 21)),
    "biela":        (lambda v: biela(), [None], "pistones", "centro", (0, 0, 21)),
    "volante":      (volante, "sab", "volante", "centro", (24, 0, 0)),
    "culata":       (culata, "sab", "culata", "arriba", (0, 0, 42)),
    "valvula":      (lambda v: valvula(), [None], "culata", "arriba", (0, 0, 30)),
    "levas_adm":    (lambda v: leva(v, True), "sab", "levas", "arriba", (0, 0, 56)),
    "levas_esc":    (lambda v: leva(v, False), "sab", "levas", "arriba", (0, 0, 56)),
    "bujias":       (bujia, "sab", "bujias", "arriba", (0, 0, 80)),
    "admision":     (admision, "sab", "admision", "exterior", (-8, -62, 0)),
    "filtro":       (filtro, "sab", "filtro", "exterior", (36, -20, 22)),
    "escape":       (escape, "sab", "escape", "exterior", (0, 34, 0)),
    "radiador":     (radiador, "sab", "radiador", "exterior", (-40, 0, 0)),
    "carrera":      (lambda v: carrera(), [None], None, None, (0, 0, 0)),
}


def nombre(base, v):
    if v is None:
        return "motor_" + base
    if base.startswith("levas_"):
        return f"motor_levas_{v}_{base[6:]}"
    return f"motor_{base}_{v}"


def variantes(base):
    return ["serie", "a", "b"] if CATALOGO[base][1] == "sab" else [None]


# ------------------------------------------------------------------ paso a objetos
def srgb(h):
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]


def material_final():
    """Un unico material: color por vertice; metal y rugosidad leidos de la paleta."""
    m = bpy.data.materials.get("motor") or bpy.data.materials.new("motor")
    if m.get("listo"):
        return m
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    at = nt.nodes.new("ShaderNodeVertexColor")
    at.layer_name = "Color"
    nt.links.new(at.outputs["Color"], bsdf.inputs["Base Color"])
    for canal, entrada in (("metal", "Metallic"), ("rugosidad", "Roughness")):
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image, t.interpolation = imagen_paleta(canal), "Closest"
        nt.links.new(t.outputs["Color"], bsdf.inputs[entrada])
    m["listo"] = True
    return m


def imagen_paleta(canal, lado=64):
    im = bpy.data.images.get("paleta_" + canal)
    if im:
        return im
    im = bpy.data.images.new("paleta_" + canal, lado, lado)
    im.colorspace_settings.name = "sRGB" if canal == "color" else "Non-Color"
    px = [0.0] * (lado * lado * 4)
    vals = list(PALETA.values())
    paso = lado // CELDAS
    for j in range(lado):
        for i in range(lado):
            c, me, ru = vals[(j // paso) * CELDAS + i // paso]
            rgb = {"color": srgb(c), "metal": [me] * 3, "rugosidad": [ru] * 3}[canal]
            px[(j * lado + i) * 4:(j * lado + i) * 4 + 4] = rgb + [1.0]
    im.pixels = px
    return im


def a_objeto(pz, nom, origen):
    """Centra en su punto de montaje, triangula, escala a studs y fija color, UV y normales."""
    bm = pz.bm
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bmesh.ops.transform(bm, matrix=Matrix.Scale(ESCALA, 4) @ Matrix.Translation(-origen), verts=bm.verts)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    col = me.color_attributes.new("Color", "BYTE_COLOR", "CORNER")
    uv = me.uv_layers.new(name="paleta")
    nombres = list(PALETA)
    for p in me.polygons:
        i = p.material_index
        c = srgb(PALETA[nombres[i]][0]) + [1.0]
        u = ((i % CELDAS + 0.5) / CELDAS, (i // CELDAS + 0.5) / CELDAS)
        for l in p.loop_indices:
            col.data[l].color_srgb = c
            uv.data[l].uv = u
        p.material_index = 0
    me.materials.append(material_final())
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(33))
    o = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def construir(solo=None):
    """Genera los objetos unicos, cada uno con origen en su montaje. Devuelve {nombre: objeto}."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sal = {}
    for base, (f, *_r) in CATALOGO.items():
        if solo and base not in solo:
            continue
        for v in variantes(base):
            org = Vector((0, 0, 0)) if base in LOCALES else instancias(base, v)[0][0].copy()
            if base == "bujias":
                org.x = 0
            o = a_objeto(f(v), nombre(base, v), org)
            o["base"], o["var"] = base, v or ""
            sal[o.name] = o
    return sal


def matriz(base, pos, giro, despiece=0.0):
    p = (pos + Vector(CATALOGO[base][4]) * despiece) * ESCALA
    return Matrix.Translation(p) @ Matrix.Rotation(math.radians(giro), 4, "X")


def montaje(eleccion=None, cig=0.0):
    """[(base, nombre, pos, giro)] del motor completo. eleccion = {hueco: 'serie'|'a'|'b'}."""
    e = eleccion or {}
    sal = []
    for base, (_f, _v, hueco, _g, _d) in CATALOGO.items():
        if base == "carrera":
            continue
        v = e.get(hueco, "serie") if variantes(base)[0] else None
        for pos, giro in instancias(base, v, cig, e.get("ciguenal", "serie"), e.get("levas", "serie")):
            sal.append((base, nombre(base, v), pos, giro))
    return sal


# ------------------------------------------------------------------ exportacion
def rbx(v, n=4):
    """Blender (x, y, z) -> Roblox (x, z, -y)."""
    return [round(v[0], n) + 0.0, round(v[2], n) + 0.0, round(-v[1], n) + 0.0]


def tris(o):
    return len(o.data.polygons)


def exportar(objs):
    os.makedirs(EXPORT, exist_ok=True)
    fichas = {}
    for nom, o in objs.items():
        base, v = o["base"], o["var"] or None
        _f, _v, hueco, grupo, d = CATALOGO[base]
        lo = Vector(min(p.co[i] for p in o.data.vertices) for i in range(3))
        hi = Vector(max(p.co[i] for p in o.data.vertices) for i in range(3))
        t, c, d = hi - lo, (hi + lo) / 2, Vector(d)
        fichas[nom] = {
            "hueco": hueco, "variante": v, "triangulos": tris(o),
            "dimensiones": [round(t.x, 4), round(t.z, 4), round(t.y, 4)],
            "centro_malla": rbx(c),
            "montaje": [{"posicion": rbx(p * ESCALA), "giro_x": round(g, 3)} for p, g in instancias(base, v)],
            "despiece": {"grupo": grupo, "eje": rbx(d.normalized()) if d.length else [0, 0, 0],
                         "distancia": round(d.length * ESCALA, 3)},
        }
        o.matrix_world = matriz(base, *instancias(base, v)[0]) if base != "valvula" else \
            matriz(base, instancias(base, v)[0][0], 0)
    doc = {
        "unidades": "studs (1 stud = 10 cm); ejes de Roblox: X atras, Y arriba, -Z escape / +Z admision",
        "origen": "eje del ciguenal, centro del motor",
        "uso": "part.Size = dimensiones; part.CFrame = base * CFrame.new(posicion) "
               "* CFrame.Angles(math.rad(giro_x), 0, 0) * CFrame.new(centro_malla)",
        "animacion": {
            "nota": "th = giro del ciguenal alrededor de +X. Ciguenal y volante giran th; levas th/2. "
                    "Por cilindro a = th + desfase: munequilla en Y = r cos a, Z = r sin a; "
                    "bulon en Y = r cos a + sqrt(biela^2 - (r sin a)^2); giro_x de la biela = -asin(r sin a / biela)",
            "media_carrera": {k: r * ESCALA for k, r in MEDIA_CARRERA.items()},
            "biela": BIELA * ESCALA, "desfase_grados": [0, 180, 180, 0], "orden_encendido": [1, 3, 4, 2],
            "alzada_valvula_reposo": {k: {"admision": [round(alzada(k, c, True) * ESCALA, 4) for c in range(4)],
                                          "escape": [round(alzada(k, c, False) * ESCALA, 4) for c in range(4)]}
                                      for k in LEVAS},
            "alzada_nota": "el montaje de motor_valvula corresponde a levas de serie; con otras, "
                           "desplazar a lo largo de su eje la diferencia de alzada",
        },
        "piezas": fichas,
    }
    with open(os.path.join(EXPORT, "motor.json"), "w") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
    for canal in ("color", "metal", "rugosidad"):
        im = imagen_paleta(canal)
        im.filepath_raw, im.file_format = os.path.join(EXPORT, f"paleta_{canal}.png"), "PNG"
        im.save()
    # global_scale 0.01 deja en el archivo 1 unidad = 1 stud, con escala de objeto 1
    bpy.ops.export_scene.fbx(filepath=os.path.join(EXPORT, "motor.fbx"), object_types={"MESH"}, global_scale=0.01,
                             axis_forward="-Z", axis_up="Y", bake_space_transform=True, mesh_smooth_type="OFF",
                             colors_type="SRGB", bake_anim=False, use_custom_props=False, path_mode="STRIP")
    return fichas


# ------------------------------------------------------------------ version web
WEB_MOTOR = {
    "archivo": "web/motor.glb",
    "ejes": "Los mismos que este JSON y que three.js: Y arriba, metro derecho. El motor mira hacia -X (correa y radiador); "
            "+Z es la admision, el lado cortado.",
    "escala": "1 unidad = 10 cm. Para meterlo en coche.glb (metros), ver motor_carrera en coche.json.",
    "colocar": "Un nodo por malla, geometria relativa a su punto de montaje y ya colocado en montaje[0]. Ocultar las variantes no "
               "elegidas y motor_carrera. No sumar centro_malla: solo sirve en Roblox. "
               "m.position.set(...posicion); m.rotation.x = rad(giro_x).",
    "repetidas": "pistones, biela, bujias y valvula traen una sola malla: clonar una por cada entrada de montaje.",
    "animacion": "Vale la nota de 'animacion' tal cual, con rotation.x en radianes.",
    "material": "Un unico material: color por vertice y textura metal/rugosidad de 64 px incrustada. Con metal hace falta entorno: "
                "scene.environment con RoomEnvironment basta.",
    "extensiones": "KHR_mesh_quantization (normales de 8 bits); GLTFLoader la lee sin decodificador. Sin Draco.",
}


def exportar_glb(objs, ruta):
    """GLB con los objetos donde esten. Normales, colores y UV en enteros para que pese menos."""
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    for o in bpy.context.scene.objects:
        o.select_set(False)
    puestos = []
    for o in objs.values():
        o.select_set(True)
        if not o.modifiers:                       # biseles suaves: menos vertices repetidos
            o.data.set_sharp_from_angle(angle=math.radians(50))
            m = o.modifiers.new("normales", "WEIGHTED_NORMAL")
            m.keep_sharp, m.weight = True, 100
            puestos.append((o, m))
    bpy.ops.export_scene.gltf(filepath=ruta, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
                              export_animations=False, export_extras=False, export_draco_mesh_compression_enable=False)
    for o, m in puestos:
        o.modifiers.remove(m)
        o.data.set_sharp_from_angle(angle=math.radians(33))
    aligerar_glb(ruta)


def aligerar_glb(ruta):
    """Reescribe los atributos: NORMAL int8, COLOR_0 uint8, TEXCOORD_0 uint16. Posiciones intactas (float32)."""
    import numpy as np
    b = open(ruta, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    j, datos = json.loads(b[20:20 + n]), b[28 + n:]
    tipos = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4", 5120: "i1"}
    comp = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
    destino = {}
    for me in j["meshes"]:
        for p in me["primitives"]:
            for a, i in p["attributes"].items():
                destino[i] = a
    bin_, vistas = bytearray(), []

    def vista(raw, paso=None, meta=None):
        v = {"buffer": 0, "byteOffset": len(bin_), "byteLength": len(raw)}
        if paso:
            v["byteStride"] = paso
        if meta:
            v["target"] = meta
        bin_.extend(raw + b"\0" * (-len(raw) % 4))
        vistas.append(v)
        return len(vistas) - 1

    for im in j.get("images", []):
        v = j["bufferViews"][im["bufferView"]]
        o = v.get("byteOffset", 0)
        im["bufferView"] = vista(datos[o:o + v["byteLength"]])
    for i, ac in enumerate(j["accessors"]):
        v = j["bufferViews"][ac["bufferView"]]
        o, k = v.get("byteOffset", 0) + ac.get("byteOffset", 0), comp[ac["type"]]
        t = np.dtype(tipos[ac["componentType"]])
        x = np.frombuffer(datos, t, ac["count"] * k, o).reshape(-1, k)
        a = destino.get(i)
        f = x / np.iinfo(t).max if ac.get("normalized") else x
        if a == "NORMAL":
            f = f / np.maximum(np.linalg.norm(f, axis=1, keepdims=True), 1e-9)
            y = np.zeros((len(x), 4), "i1")
            y[:, :3] = np.round(f * 127)
            ac.update(componentType=5120, normalized=True)
        elif a == "COLOR_0":
            y = np.full((len(x), 4), 255, "u1")
            y[:, :3] = np.round(np.clip(f[:, :3], 0, 1) * 255)
            ac.update(componentType=5121, normalized=True, type="VEC4")
        elif a == "TEXCOORD_0":
            y = np.round(np.clip(f, 0, 1) * 65535).astype("<u2")
            ac.update(componentType=5123, normalized=True)
        else:
            y = x
        if a in ("NORMAL", "COLOR_0", "TEXCOORD_0"):
            ac.pop("min", None)
            ac.pop("max", None)
        ac.pop("byteOffset", None)
        ac["bufferView"] = vista(y.tobytes(), y.dtype.itemsize * y.shape[1] if a else None, 34962 if a else 34963)
    j["bufferViews"], j["buffers"] = vistas, [{"byteLength": len(bin_)}]
    for c in ("extensionsUsed", "extensionsRequired"):
        j[c] = sorted(set(j.get(c, [])) | {"KHR_mesh_quantization"})
    t = json.dumps(j, separators=(",", ":")).encode()
    t += b" " * (-len(t) % 4)
    with open(ruta, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(t) + len(bin_)) + struct.pack("<I4s", len(t), b"JSON") + t)
        f.write(struct.pack("<I4s", len(bin_), b"BIN\0") + bytes(bin_))


def exportar_web(objs):
    """export/web/motor.glb y campo "web" de motor.json. No toca el FBX."""
    for o in objs.values():
        p, g = instancias(o["base"], o["var"] or None)[0]
        o.matrix_world = matriz(o["base"], p, g)
    exportar_glb(objs, os.path.join(EXPORT, "web", "motor.glb"))
    ruta = os.path.join(EXPORT, "motor.json")
    with open(ruta) as f:
        doc = json.load(f)
    doc["web"] = WEB_MOTOR
    with open(ruta, "w") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)


def informe(objs):
    for nom, o in objs.items():
        print(f"{nom:28s} {tris(o):6d}")
    for v in ("serie", "a", "b"):
        e = {CATALOGO[b][2]: v for b in CATALOGO if CATALOGO[b][2]}
        print("montado", v, sum(tris(objs[n]) for _b, n, _p, _g in montaje(e)))
    print("mallas unicas", sum(tris(o) for o in objs.values()))


# ------------------------------------------------------------------ comprobacion de encaje
# Contactos esperados (tornillos roscados, ejes en sus apoyos, vastagos en su guia).
CONTACTOS = {frozenset(p) for p in (
    ("bloque", "ciguenal"), ("culata", "valvula"), ("culata", "levas_adm"), ("culata", "levas_esc"), ("culata", "bujias"),
    ("biela", "pistones"), ("bloque", "radiador"), ("culata", "radiador"), ("volante", "ciguenal"), ("filtro", "admision"),
    ("bloque", "carter"), ("carter", "ciguenal"),
)}


def comprobar(objs):
    malo = 0
    arboles = {}

    def arbol(n, m):
        me = objs[n].data
        return BVHTree.FromPolygons([m @ v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons])

    casos = [({}, 0)]
    for h in {c[2] for c in CATALOGO.values() if c[2]}:
        casos += [({h: "a"}, 0), ({h: "b"}, 0)]
    for v in "ab":
        casos.append(({c[2]: v for c in CATALOGO.values() if c[2]}, 0))
    for vc in ("serie", "a", "b"):
        for vl, vp in (("serie", "serie"), ("b", "a"), ("a", "b")):
            casos += [({"ciguenal": vc, "levas": vl, "pistones": vp}, g) for g in range(0, 720, 30)]
    vistos = {}
    for e, cig in casos:
        ps = montaje(e, cig)
        ts = []
        for b, n, p, g in ps:
            k = (n, tuple(round(x, 3) for x in p), round(g, 3))
            if k not in arboles:
                arboles[k] = arbol(n, matriz(b, p, g))
            ts.append((b, n, k))
        for i in range(len(ts)):
            for j in range(i):
                par = frozenset((ts[i][0], ts[j][0]))
                clave = (ts[i][2], ts[j][2])
                if par in CONTACTOS or clave in vistos:
                    continue
                vistos[clave] = 1
                q = arboles[ts[i][2]].overlap(arboles[ts[j][2]])
                if q:
                    malo += 1
                    c = [objs[ts[i][1]].data.polygons[a].center for a, _ in q[:1]]
                    print("CRUCE", ts[i][1], ts[j][1], len(q), "giro", cig, [round(x / ESCALA, 1) for x in c[0]])
    print("cruces no previstos:", malo, "| pares probados:", len(vistos))


if __name__ == "__main__":
    objetos = construir()
    informe(objetos)
    if "web" not in sys.argv:
        exportar(objetos)
    exportar_web(objetos)
    if "comprobar" in sys.argv:
        comprobar(objetos)
