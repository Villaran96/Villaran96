#!/usr/bin/env python3
"""Simula la economía de lanzamiento descrita en roblox/docs/economia.md.

Uso: python3 roblox/herramientas/simular_economia.py   (solo biblioteca estándar)

Las piezas y su efecto en CV/t salen de «Modelo de piezas» en diseno.md. Los precios y los
hábitos de juego son supuestos: cámbialos aquí arriba y vuelve a ejecutar.
"""
import functools
import itertools

# ---------- Ingresos ----------
MIN_POR_CARRERA = 4.0          # supuesto: carrera, preparación, resultado y rato de taller
BASE, PUESTO_MEDIO = 100, 30   # terminar; media de 60/45/30/20/10/0 redondeada
MULT = {"C": 1.0, "B": 1.2, "A": 1.4, "S": 1.6}
DOBLES_AL_DIA = 3              # las primeras carreras completas del día pagan doble
RETO_SEMANAL, CARRERAS_RETO = 1000, 10
TOPE_DIARIO = 60               # desde aquí cada carrera paga la mitad

# ---------- Gastos ----------
# Para ampliar el juego basta añadir huecos: cada hueco pertenece a un sistema y a una clase de
# precio, y trae dos variantes. El turbo es la excepción: sus dos variantes tienen precio propio.
CLASES = {"barata": 300, "media": 800, "grande": 1600}      # precio en grado 1
HUECOS = {
    "motor": {"barata": "bujias filtro volante radiador", "media": "admision escape engrase centralita inyeccion muelles",
              "grande": "ciguenal pistones culata levas bielas bloque"},
    "transmision": {"barata": "final", "media": "embrague diferencial", "grande": "caja"},
    "chasis": {"barata": "neumaticos suspension amortiguadores llantas frenos", "media": "paneles", "grande": ""},
}
# Relleno para medir una ampliación a 36 huecos; sustituir por los nombres reales de diseno.md.
AERO = {"aero": {"barata": "aero1 aero2 aero3", "media": "aero4 aero5 aero6", "grande": "aero7 aero8 aero9"}}
F2, F3 = 1.5, 2.5              # coste de los grados 2 y 3 respecto al grado 1
TURBO = {"turbo_peq": (5000, 5000, 8000), "turbo_gra": (16000, 12000, 16000)}
COCHE2 = 10000
ACABADOS = (600, 1800, 4800)   # pulido, anodizado, grabado; por cada pieza
PLAZAS = (1000, 2000, 4000, 6000, 8000, 10000)

# ---------- Compras con Robux ----------
KIT = 2500                     # pernos del Kit de Arranque (49 R$)
TOPE_PAQUETES = 10000          # máximo de pernos comprados cada 7 días

PERFILES = {"15 min": 15, "45 min": 45, "180 min": 180}


G1, PIEZAS = {}, []


def cargar(huecos):
    """Deja listo el catálogo para una lista de huecos."""
    G1.clear()
    for clases in huecos.values():
        for clase, nombres in clases.items():
            G1.update({h: CLASES[clase] for h in nombres.split()})
    PIEZAS[:] = [f"{h}_{v}" for h in G1 for v in "AB"] + list(TURBO)
    assert len(PIEZAS) == 2 * (len(G1) + 1)


def coste(pieza, grado):
    if pieza in TURBO:
        return TURBO[pieza][grado - 1]
    return int(G1[pieza[:-2]] * (1, F2, F3)[grado - 1])


cargar(HUECOS)

# ---------- Modelo de potencia de diseno.md, grado 1, 95 °C o menos ----------
# opción: cilindrada, corte, compresión, flujo, pico, caída, margen de bujía, kg, boost, desde rpm
NEUTRO = dict(cil=1, corte=1, comp=0, flujo=1, pico=0, caida=0, buj=0, kg=0, boost=0, desde=0)
OPCIONES = {
    "ciguenal_A": dict(cil=1.10, corte=0.92), "ciguenal_B": dict(cil=0.93, corte=1.08),
    "pistones_A": dict(comp=1.5), "pistones_B": dict(comp=-1.0),
    "culata_A": dict(flujo=1.15, pico=200, caida=0.05), "levas_B": dict(pico=900, caida=0.20),
    "admision_B": dict(flujo=1.08, pico=300), "filtro_A": dict(flujo=1.06),
    "bujias_A": dict(buj=0.25), "escape_A": dict(flujo=1.10, pico=200, caida=0.05, kg=-6),
    "volante_A": dict(kg=-5), "radiador_B": dict(kg=-5), "neumaticos_B": dict(kg=-6),
    "turbo_peq": dict(boost=0.4, desde=2200), "turbo_gra": dict(boost=0.9, desde=3800),
}


def cvt(montaje):
    d = dict(NEUTRO)
    for p in montaje:
        for k, v in OPCIONES[p].items():
            d[k] = d[k] * v if k in ("cil", "corte", "flujo") else d[k] + v
    vol, pico, caida, mejor = 2 * d["cil"], 3800 + d["pico"], 0.45 + d["caida"], 0
    for n in range(2000, int(6200 * d["corte"]) + 1, 50):
        boost = d["boost"] if n >= d["desde"] else 0
        forma = max(0.2, 1 - (caida if n < pico else 0.9) * (n / pico - 1) ** 2)
        aire = min(1, 11600 * d["flujo"] * (1 + boost) / (vol * n))
        picado = max(0, 0.15 * d["comp"] + 0.6 * boost - 0.2 - d["buj"])
        par = 180 * vol / 2 * (1 + 0.04 * d["comp"]) * forma * aire
        par *= max(0.75, 1 - 0.5 * picado) * (1 + 0.7 * boost)
        mejor = max(mejor, par * n / 7024)
    return mejor / (1150 + d["kg"]) * 1000


def montajes():
    huecos = {}
    for p in OPCIONES:
        huecos.setdefault(p.split("_")[0], [None]).append(p)
    return [(m, cvt(m)) for m in (frozenset(x for x in c if x) for c in itertools.product(*huecos.values()))]


MONTAJES = montajes()
SERIE, MAX_G1 = cvt(()), max(v for _, v in MONTAJES)
COMPETITIVO = {"B": 135, "A": 180, "S": 0.95 * MAX_G1}   # 90 % del límite; S, 95 % del máximo G1


@functools.lru_cache(None)
def mejor_cvt(tiene):
    return max(v for m, v in MONTAJES if m <= tiene)


def categoria(v):
    return "C" if v <= 115 else "B" if v <= 150 else "A" if v <= 200 else "S"


def ruta():
    """Camino más barato, solo con grado 1, hasta ser competitivo en B, A y S."""
    tiene, pasos = set(), []
    for cat, minimo in COMPETITIVO.items():
        m, _ = min((x for x in MONTAJES if x[1] >= minimo),
                   key=lambda x: (sum(coste(p, 1) for p in x[0] - tiene), -x[1]))
        pasos += [(p, 1) for p in sorted(m - tiene, key=lambda p: (coste(p, 1), p))]
        tiene |= m
        pasos.append(("hito", cat))
        if cat == "A":
            pasos.append(("coche2", 1))
    return pasos


RUTA = ruta()


def precio(paso):
    return 0 if paso[0] == "hito" else COCHE2 if paso[0] == "coche2" else coste(*paso)


def simular(minutos, doble=False, kit=False, paquetes=False, dorada=False, puesto=PUESTO_MEDIO,
            min_carrera=MIN_POR_CARRERA, dias=720):
    """60 % del dinero va a la ruta de categorías y 40 % a la pieza más barata que falte."""
    en_ruta = {s for s in RUTA if s[0] not in ("hito", "coche2")}
    resto = sorted(((p, g) for p in PIEZAS for g in (1, 2, 3) if (p, g) not in en_ruta),
                   key=lambda s: (precio(s), s))
    cola, tiene, hitos, foto = list(RUTA), set(), {}, {}
    a = b = ganado = pendiente = 0.0
    cat, sequia, ultima = "C", 0.0, 0.0

    def cobrar(x):
        nonlocal a, b, ganado
        ganado += x
        a, b = (a + 0.6 * x, b + 0.4 * x) if cola else (a, b + x)

    def comprar(t):
        nonlocal a, b, cat, sequia, ultima, resto
        while True:
            if cola and a >= precio(cola[0]):
                s = cola.pop(0)
                a -= precio(s)
                if s[0] == "hito":
                    hitos[f"Competitivo en {s[1]}"] = t
                    if not cola:         # ya en S: junta el dinero y completa primero la colección
                        b, a = a + b, 0
                        resto.sort(key=lambda s: (s[1] > 1, precio(s), s))
                    continue
                if s[0] == "coche2":
                    hitos["Segundo coche"] = t
                    continue
            else:
                # la más barata cuyo grado anterior ya se tiene
                s = next((r for r in resto if r[1] == 1 or (r[0], r[1] - 1) in tiene), None)
                if not s or b < precio(s):
                    return
                resto.remove(s)
                b -= precio(s)
            tiene.add(s)
            if cola:
                sequia = max(sequia, t - ultima)
            ultima = t
            nueva = categoria(mejor_cvt(frozenset(p for p, g in tiene if g == 1 and p in OPCIONES)))
            if nueva != cat:
                cat = nueva
                hitos[f"Entra en {cat}"] = t
            if "Todas las piezas" not in hitos and sum(g == 1 for _, g in tiene) == len(PIEZAS):
                hitos["Todas las piezas"] = t
            if len(tiene) == 3 * len(PIEZAS):
                hitos["Todo en grado 3"] = t

    for dia in range(1, dias + 1):
        if kit and dia == 1:
            cobrar(KIT)
        if paquetes and dia % 7 == 1:
            cobrar(TOPE_PAQUETES)
        pendiente += minutos / min_carrera
        hoy = int(pendiente)
        pendiente -= hoy
        for i in range(hoy):
            t = dia - 1 + (i + 1) / hoy
            extra = 1 + (i < DOBLES_AL_DIA) + doble + 0.5 * dorada
            cobrar((BASE + puesto) * MULT[cat] * extra * (0.5 if i >= TOPE_DIARIO else 1))
            comprar(t)
        if dia % 7 == 0 and 7 * minutos / min_carrera >= CARRERAS_RETO:
            cobrar(RETO_SEMANAL)
            comprar(dia)
        foto[dia] = (ganado, sum(g == 1 for _, g in tiene), len(tiene) / (3 * len(PIEZAS)), cat)
    return hitos, foto, sequia


def dia(x):
    return "—" if x is None else f"{max(x, 0.1):.1f}" if x < 10 else f"{x:.0f}"


CASOS = {"Gratis": {}, "Típico": dict(kit=True, doble=True),
         "Máximo": dict(kit=True, doble=True, paquetes=True, dorada=True)}
HITOS = ["Entra en B", "Competitivo en B", "Competitivo en A", "Segundo coche",
         "Competitivo en S", "Todas las piezas", "Todo en grado 3"]


def informe(nombre):
    n1 = sum(coste(p, 1) for p in PIEZAS)
    todo = sum(coste(p, g) for p in PIEZAS for g in (1, 2, 3))
    print(f"\n===== {nombre}: {len(G1) + 1} huecos, {len(PIEZAS)} piezas =====")
    print(f"Todas en grado 1: {n1}. Todo en grado 3: {todo}")
    res = {(p, c): simular(m, **k) for p, m in PERFILES.items() for c, k in CASOS.items()}
    print("Días hasta cada hito")
    print("| Hito | " + " | ".join(f"{p} {c}" for c in CASOS for p in PERFILES) + " |")
    for h in HITOS:
        print(f"| {h} | " + " | ".join(dia(res[p, c][0].get(h)) for c in CASOS for p in PERFILES) + " |")
    print("| Mayor espera sin pieza nueva, antes de S | " + " | ".join(f"{res[p, c][2]:.1f}" for c in CASOS for p in PERFILES) + " |")
    print("Estado los días 1, 7 y 28: pernos ganados · piezas · % de mejoras · categoría")
    for c in CASOS:
        for p in PERFILES:
            print(f"| {c} {p} | " + " | ".join("{:.0f} · {} · {:.0%} · {}".format(*res[p, c][1][d]) for d in (1, 7, 28)) + " |")
    acabados = len(PIEZAS) * sum(ACABADOS)
    fijo = todo + COCHE2 + acabados + sum(PLAZAS)
    print(f"Gastos fijos: piezas {todo}, coche {COCHE2}, acabados {acabados}, plazas {sum(PLAZAS)} = {fijo}")
    for p, m in PERFILES.items():
        for c in ("Gratis", "Típico"):
            f = simular(m, dias=1000, **CASOS[c])[1]
            fin = next((d for d in f if f[d][0] >= fijo), None)
            print(f"| {p} {c} | ganado al día 180: {f[180][0]:.0f} | gastos fijos agotados el día {fin} |")


def main():
    print(f"CV/t de serie {SERIE:.0f}; máximo con grado 1 {MAX_G1:.0f}")
    print("Ruta:", ", ".join(f"{s[0]}{' ' + s[1] if s[0] == 'hito' else ''}" for s in RUTA))
    print("Coste de la ruta hasta S, con segundo coche:", sum(map(precio, RUTA)))
    cargar({**HUECOS, **AERO})
    informe("Ampliado con aerodinámica")
    cargar(HUECOS)
    informe("Lanzamiento")

    print("\nSensibilidad, 45 min gratis: Competitivo en A / Competitivo en S / todo en grado 3")
    for nombre, k in {"base": {}, "siempre último": dict(puesto=0), "siempre primero": dict(puesto=60),
                      "3 min por carrera": dict(min_carrera=3), "6 min por carrera": dict(min_carrera=6)}.items():
        h = simular(45, **k)[0]
        print(f"| {nombre} | " + " | ".join(dia(h.get(x)) for x in ("Competitivo en A", "Competitivo en S", "Todo en grado 3")) + " |")

    print("\nGranjeo, pernos por minuto en C sin dobles")
    print(f"| terminar solo, 1.º, 110 s | {160 / 110 * 60:.0f} |")
    print(f"| terminar último, 110 s | {100 / 110 * 60:.0f} |")
    print(f"| abandonar tras el sector 1 (15 pernos en 35 s) | {15 / 35 * 60:.0f} |")
    print(f"| abandonar tras el sector 2 (40 pernos en 65 s) | {40 / 65 * 60:.0f} |")

    print("\nPrevisión mensual: usuarios diarios · % que compra cada día · R$ por comprador y día")
    for n, (dau, conv, gasto) in {"Bajo": (300, .003, 60), "Medio": (3000, .008, 120), "Alto": (30000, .015, 190)}.items():
        bruto = dau * 30 * conv * gasto
        print(f"| {n} | {dau} | {conv:.1%} | {gasto} | bruto {bruto:.0f} R$ | neto {bruto * .7:.0f} R$ | {bruto * .7 * .0038:.0f} USD |")


if __name__ == "__main__":
    main()
