"""Imagenes de revision del coche. Uso: python render_coche.py [serie|a|b|perfil|capo|variantes|detras|bajos ...] [muestras=N] [tam=PORCENTAJE] [salida=DIR]"""
import math
import sys

import bpy  # antes que mathutils
from mathutils import Matrix, Vector

import coche as C
import motor as M
import render as R


TAM = int(R.OPC.get("tam", 100))


def disparar(nom, w, h):
    bpy.context.scene.render.resolution_percentage = TAM
    R.disparar(nom, w, h)


def escena(eleccion=None, abierto=0.0, angulo=4.0, motor=True, completo=False):
    objs = C.construir()
    ps = [(objs[n].data, objs[n], m) for n, m in C.montaje(objs, eleccion, 0, abierto, angulo)]
    alto = C.MOTOR + C.Z * C.sube("carroceria", eleccion)
    if motor:
        nombres = {}
        for base, nom, pos, giro in (M.montaje() if completo else [("carrera", "motor_carrera", Vector((0, 0, 0)), 0)]):
            if nom not in nombres:
                f = M.CATALOGO[base][0]
                v = nom.split("_")[-1] if nom.split("_")[-1] in ("serie", "a", "b") else ("serie" if "levas" in nom else None)
                org = Vector((0, 0, 0)) if base in M.LOCALES else M.instancias(base, v)[0][0].copy()
                if base == "bujias":
                    org.x = 0
                nombres[nom] = M.a_objeto(f(v), nom, org)
                nombres[nom].hide_render = True
            ps.append((nombres[nom].data, nombres[nom], Matrix.Translation(alto * M.ESCALA) @ M.matriz(base, pos, giro)))
    for o in objs.values():
        o.hide_render = True
    for me, orig, m in ps:
        o = orig.copy()
        o.hide_render = False
        o.matrix_world = m
        bpy.context.scene.collection.objects.link(o)


def foto(nom, az, el, dist, mira=(0, 0, 8.2), lente=60, w=1280, h=800, orto=None, k=3.2, **kw):
    escena(**kw)
    if el > 0:
        R.suelo(0)
    # el coche mira a -X: principal delante a la izquierda
    c = (0, 0, 8)
    R.luz((-9 * k, -8 * k, 11 * k), c, 7 * k, 1000 * k * k, (1, 0.96, 0.9))
    R.luz((6 * k, -10 * k, 5 * k), c, 7 * k, 420 * k * k, (0.85, 0.93, 1))
    R.luz((6 * k, 10 * k, 9 * k), c, 5 * k, 700 * k * k, (1, 0.93, 0.85))
    R.camara(mira, az, el, dist, lente, orto)
    disparar(nom, w, h)


def todas(v):
    return {h: v for h in C.IDS}


FILAS = ["neumaticos", "suspension", "diferencial", "final", "aleron", "splitter", "capo", "bajos"]
ROTULOS = {"neumaticos": "Neumáticos", "suspension": "Suspensión", "diferencial": "Diferencial", "final": "Grupo final", "aleron": "Alerón",
           "splitter": "Splitter", "capo": "Capó", "bajos": "Bajos (serie: no hay)"}
GIROS = {"neumaticos": 35, "suspension": 60, "diferencial": 35, "final": 150, "aleron": 50, "splitter": -60, "capo": -60, "bajos": -60}


def variantes():
    objs = C.construir()
    for o in objs.values():
        o.hide_render = True
    CW, CH, SEPB = 3.0, 2.2, 1.0
    blanco = R.simple("txt", "F4EEE0", 0.9, 0.9)
    for i, h in enumerate(FILAS):
        blq, fila = i // 4, i % 4
        x0, z = blq * (3 * CW + SEPB) - (3 * CW + SEPB) / 2, (1.5 - fila) * CH
        rot = Matrix.Rotation(math.radians(-28 if h == "bajos" else 22), 4, "X") @ Matrix.Rotation(math.radians(GIROS[h]), 4, "Z")
        cajas, tam = {}, 0
        for v in ("serie", "a", "b"):
            grupo = [(o, C.matriz(C.instancias(o["base"], v)[0][0], 0, 8 if o["base"] == "aleron_hoja" else 0))
                     for o in objs.values() if C.CATALOGO[o["base"]][2] == h and o["var"] == v]
            ps = [rot @ m @ p.co for o, m in grupo for p in o.data.vertices]
            if not ps:
                continue
            lo, hi = (Vector(f(p[k] for p in ps) for k in range(3)) for f in (min, max))
            cajas[v] = (grupo, (lo + hi) / 2)
            tam = max(tam, (hi.x - lo.x) / (CW * 0.9), (hi.z - lo.z) / (CH * 0.72))
        for k, v in enumerate(("serie", "a", "b")):
            for o, m in cajas.get(v, ((), None))[0]:
                n = o.copy()
                n.hide_render = False
                n.matrix_world = Matrix.Translation(Vector((x0 + (k - 1) * CW, 0, z + 0.12))) @ Matrix.Scale(1 / tam, 4) \
                    @ Matrix.Translation(-cajas[v][1]) @ rot @ m
                bpy.context.scene.collection.objects.link(n)
        R.texto(ROTULOS[h] + ":  serie  /  A  /  B", Vector((x0, -2, z - CH * 0.43)), 0.24, blanco)
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 3.5, 0), rotation=(math.radians(90), 0, 0))
    bpy.context.object.data.materials.append(R.simple("fondo", "3A4753", 0.9))
    R.luz((-9, -14, 12), (0, 0, 0), 9, 2300, (1, 0.96, 0.9))
    R.luz((12, -10, 2), (0, 0, 0), 9, 1100, (0.88, 0.94, 1))
    W, H = 6 * CW + SEPB + 0.6, 4 * CH + 0.4
    R.camara((0, 0, -0.1), 0, 0, 25, orto=max(W, H))
    disparar("coche_variantes", 1600, int(1600 * H / W))


VISTAS = {   # el coche mira a -X: azimut -50 = delante a la izquierda
    "serie": lambda: foto("coche_serie", -52, 14, 78),
    "a": lambda: foto("coche_todo_a", -52, 14, 82, (0, 0, 8.8), eleccion=todas("a"), angulo=12),
    "b": lambda: foto("coche_todo_b", -52, 14, 78, eleccion=todas("b")),
    "perfil": lambda: foto("coche_perfil", 0, 3, 90, (0, 0, 9.2), orto=44, w=1400, h=700),
    "capo": lambda: foto("coche_capo_abierto", -46, 28, 40, (-11, 0, 9.5), abierto=60, completo=True),
    "detras": lambda: foto("coche_detras", 52, 20, 78),
    "cerca": lambda: foto("coche_capo_cerrado", -40, 30, 40, (-11, 0, 9)),
    "bajos": lambda: foto("coche_bajos_a", -40, -20, 82, (0, 0, 6), eleccion=todas("a")),
    "variantes": variantes,
}

if __name__ == "__main__":
    for q in [a for a in sys.argv[1:] if "=" not in a] or ["serie", "a", "b", "perfil", "capo", "detras", "variantes"]:
        VISTAS[q]()
