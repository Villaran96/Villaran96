"""Imagenes de revision del motor. Uso: python render.py [montado|escape|despiece|lamina|a|b|carrera ...] [muestras=N] [salida=DIR]"""
import math
import os
import sys

import bpy  # antes que mathutils
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import motor as M  # noqa: E402

OPC = dict(a.split("=") for a in sys.argv[1:] if "=" in a)
SALIDA = OPC.get("salida", os.path.join(M.AQUI, "renders"))
MUESTRAS = int(OPC.get("muestras", 64))


def simple(nombre, hexa, rug=0.7, emite=0.0):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    c = [(v / 12.92 if v < 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in M.srgb(hexa)] + [1]
    b.inputs["Base Color"].default_value, b.inputs["Roughness"].default_value = c, rug
    if emite:
        b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = c, emite
    return m


def luz(pos, mira, tam, pot, color=(1, 1, 1)):
    d = bpy.data.lights.new("l", "AREA")
    d.size, d.energy, d.color = tam, pot, color
    o = bpy.data.objects.new("l", d)
    o.location = pos
    o.rotation_euler = (Vector(mira) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)


def camara(mira, az, el, dist, lente=60, orto=None):
    a, e = math.radians(az), math.radians(el)
    d = bpy.data.cameras.new("c")
    d.lens = lente
    if orto:
        d.type, d.ortho_scale = "ORTHO", orto
    o = bpy.data.objects.new("c", d)
    v = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    o.location = Vector(mira) + v * dist
    o.rotation_euler = (-v).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o


def disparar(nom, w, h, fondo="2A333D"):
    s = bpy.context.scene
    s.render.engine, s.cycles.device, s.cycles.samples = "CYCLES", "CPU", MUESTRAS
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 5
    s.render.resolution_x, s.render.resolution_y = w, h
    s.view_settings.view_transform = "Standard"
    wd = bpy.data.worlds.new("w")
    wd.use_nodes = True
    bg = next(n for n in wd.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = [((v + 0.055) / 1.055) ** 2.4 for v in M.srgb("AEBBC6")] + [1]
    bg.inputs[1].default_value = 0.9
    s.world = wd
    s.render.filepath = os.path.join(SALIDA, nom + ".png")
    os.makedirs(SALIDA, exist_ok=True)
    bpy.ops.render.render(write_still=True)
    print("ok", nom)


def suelo(z, hexa="34404B"):
    bpy.ops.mesh.primitive_plane_add(size=3000, location=(0, 0, z))
    bpy.context.object.data.materials.append(simple("suelo", hexa, 0.85))


def poner(objs, eleccion=None, despiece=0.0, cig=0.0):
    for o in objs.values():
        o.hide_render = True
    for base, nom, pos, giro in M.montaje(eleccion, cig):
        o = bpy.data.objects.new("i", objs[nom].data)
        o.matrix_world = M.matriz(base, pos, giro, despiece)
        bpy.context.scene.collection.objects.link(o)


def soporte(z_radiador=-8.0):
    """Solo para la imagen: caballetes de taller."""
    m = simple("sop", "1E252C", 0.6)
    p = M.Pz()
    for x in (-14, 14):
        p.entre((x - 2, -16, -18.5), (x + 2, 16, -16.5), "negro", 0.4)
        for s in (-1, 1):
            p.entre((x - 1.5, s * 9, -17), (x + 1.5, s * 11.4, -3.1 if s > 0 else -13), "negro", 0.3)
    p.entre((-41.5, -12, -18.5), (-38.5, 12, z_radiador), "negro", 0.4)
    o = M.a_objeto(p, "soporte", Vector((0, 0, 0)))
    o.data.materials.clear()
    o.data.materials.append(m)


def luces(k=1.0, c=(0, 0, 1)):
    luz((-5 * k, -9 * k, 10 * k), c, 6 * k, 900 * k * k, (1, 0.96, 0.9))
    luz((9 * k, -6 * k, 5 * k), c, 6 * k, 380 * k * k, (0.85, 0.93, 1))
    luz((4 * k, 10 * k, 8 * k), c, 5 * k, 700 * k * k, (1, 0.93, 0.85))


def montado(nom, eleccion=None, az=24, el=20, carrera=False, w=1280, h=960, cig=0.0, mira=(0.0, 0, 1.25), dist=17.5):
    objs = M.construir(["carrera"] if carrera else None)
    if not carrera:
        poner(objs, eleccion, 0, cig)
    soporte({"a": -12.0, "b": -3.5}.get((eleccion or {}).get("radiador"), -8.0))
    suelo(-1.85)
    luces()
    camara(mira, az, el, dist)
    disparar(nom, w, h)


def todas(v):
    return {c[2]: v for c in M.CATALOGO.values() if c[2]}


def despiece():
    objs = M.construir()
    poner(objs, None, 1.0)
    luces(1.8, (0, 0, 3))
    suelo(-6.5)
    camara((-1.0, 0, 3.2), 30, 20, 32, 60)
    disparar("motor_despiece", 1280, 1280)


# filas de la lamina: (base, giros de presentacion en grados X, Y, Z)
LAMINA = [("ciguenal", (0, 0, 40)), ("pistones", (0, 0, 0)), ("culata", (0, 0, 30)), ("levas_adm", (0, 0, 68)), ("volante", (0, 0, -55)),
          ("admision", (0, 0, 30)), ("filtro", (0, 0, 30)), ("bujias", (0, 0, 0)), ("escape", (0, 0, 205)), ("radiador", (0, 0, 118))]
ROTULOS = {"ciguenal": "Cigüeñal", "pistones": "Pistones", "culata": "Culata", "levas_adm": "Levas", "volante": "Volante motor",
           "admision": "Admisión", "filtro": "Filtro", "bujias": "Bujías", "escape": "Escape", "radiador": "Radiador"}


def texto(t, p, tam, mat):
    c = bpy.data.curves.new("t", "FONT")
    c.body, c.size, c.align_x, c.align_y = t, tam, "CENTER", "CENTER"
    c.materials.append(mat)
    o = bpy.data.objects.new("t", c)
    o.matrix_world = Matrix.Translation(p) @ Matrix.Rotation(math.radians(90), 4, "X")
    bpy.context.scene.collection.objects.link(o)


def lamina():
    """10 piezas x 3 variantes, en dos bloques de 5 filas. Camara ortografica de frente."""
    objs = M.construir([b for b, _ in LAMINA])
    for o in objs.values():
        o.hide_render = True
    CW, CH, SEPB = 3.0, 2.35, 1.2
    blanco = simple("txt", "F4EEE0", 0.9, 0.9)
    incl = Matrix.Rotation(math.radians(20), 4, "X")
    for i, (base, g) in enumerate(LAMINA):
        blq, fila = i // 5, i % 5
        x0 = blq * (3 * CW + SEPB) - (3 * CW + SEPB) / 2
        z = (2 - fila) * CH - 0.25
        rot = incl @ Matrix.Rotation(math.radians(g[2]), 4, "Z") @ Matrix.Rotation(math.radians(g[1]), 4, "Y")
        cajas, tam = [], 0
        for v in ("serie", "a", "b"):
            me = objs[M.nombre(base, v)].data
            ps = [rot @ p.co for p in me.vertices]
            lo = Vector(min(p[k] for p in ps) for k in range(3))
            hi = Vector(max(p[k] for p in ps) for k in range(3))
            cajas.append((me, (lo + hi) / 2))
            tam = max(tam, (hi.x - lo.x) / (CW * 0.88), (hi.z - lo.z) / (CH * 0.74))
        for k, (me, c) in enumerate(cajas):
            o = bpy.data.objects.new("i", me)
            o.matrix_world = Matrix.Translation(Vector((x0 + (k - 1) * CW, 0, z + 0.12))) @ Matrix.Scale(1 / tam, 4) @ Matrix.Translation(-c) @ rot
            bpy.context.scene.collection.objects.link(o)
        texto(ROTULOS[base] + ":  serie  /  A  /  B", Vector((x0, -2, z - CH * 0.44)), 0.24, blanco)
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 3.5, 0), rotation=(math.radians(90), 0, 0))
    bpy.context.object.data.materials.append(simple("fondo", "3A4753", 0.9))
    luz((-9, -14, 12), (0, 0, 0), 9, 2300, (1, 0.96, 0.9))
    luz((12, -10, 2), (0, 0, 0), 9, 1100, (0.88, 0.94, 1))
    W, H = 6 * CW + SEPB + 0.6, 5 * CH + 0.4
    camara((0, 0, -0.15), 0, 0, 25, orto=max(W, H))
    disparar("motor_variantes", 1600, int(1600 * H / W))


VISTAS = {
    "montado": lambda: montado("motor_montado"),
    "escape": lambda: montado("motor_montado_escape", az=155, el=22),
    "a": lambda: montado("motor_todo_a", todas("a"), mira=(0, 0, 1.5), dist=19),
    "b": lambda: montado("motor_todo_b", todas("b"), mira=(0, 0, 1.9), dist=20.5),
    "a_escape": lambda: montado("motor_todo_a_escape", todas("a"), az=155, el=22, mira=(0, 0, 1.5), dist=19),
    "b_escape": lambda: montado("motor_todo_b_escape", todas("b"), az=155, el=22, mira=(0, 0, 1.9), dist=20.5),
    "carrera": lambda: montado("motor_carrera", carrera=True),
    "despiece": despiece,
    "lamina": lamina,
}

if __name__ == "__main__":
    for q in [a for a in sys.argv[1:] if "=" not in a] or ["montado", "escape", "despiece", "lamina"]:
        VISTAS[q]()
