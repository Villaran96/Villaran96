--!strict
-- Catálogo de piezas: 18 huecos del prototipo. Los valores son diferencias sobre la serie, que es
-- la suma de las bases de `campos`. Los campos «producto» se multiplican y los «suma» se suman.
-- La primera pieza de cada hueco es la de serie. El orden importa: fija el orden del cálculo.

local Tipos = require("../Tipos")

type Dato = Tipos.Dato

local function bien(valor: number): Dato
	return { valor = valor, signo = "+" }
end
local function mal(valor: number): Dato
	return { valor = valor, signo = "-" }
end
local function neutro(valor: number): Dato
	return { valor = valor, signo = "=" }
end

local campos: { Tipos.Campo } = {
	{ id = "cilindrada", base = 1, modo = "producto" },
	{ id = "corte", base = 1, modo = "producto" },
	{ id = "compresion", base = 0, modo = "suma" }, -- puntos sobre la de serie
	{ id = "flujo", base = 1, modo = "producto" },
	{ id = "pico", base = 3800, modo = "suma" }, -- rpm
	{ id = "caida", base = 0.45, modo = "suma" }, -- cuánto cae el par por debajo del pico
	{ id = "par", base = 1, modo = "producto" },
	{ id = "parBajo", base = 1, modo = "producto" },
	{ id = "margenBujia", base = 0.20, modo = "suma" },
	{ id = "calor", base = 1, modo = "producto" },
	{ id = "inercia", base = 0.12, modo = "suma" }, -- kg·m²
	{ id = "patina", base = 1, modo = "producto" },
	{ id = "perdidaPolvo", base = 0.08, modo = "suma" },
	{ id = "refrigeracion", base = 1, modo = "producto" },
	{ id = "final", base = 4.5, modo = "suma" },
	{ id = "bloqueo", base = 0, modo = "suma" },
	{ id = "giro", base = 1, modo = "producto" },
	{ id = "suspension", base = 0, modo = "suma" }, -- cm: carrocería
	{ id = "despeje", base = 0, modo = "suma" }, -- cm: piezas que cuelgan o levantan el morro
	{ id = "rigidez", base = 1, modo = "producto" },
	{ id = "kg", base = 0, modo = "suma" },
	{ id = "roce", base = 1, modo = "producto" },
	{ id = "delFijo", base = -0.10, modo = "suma" },
	{ id = "trasFijo", base = -0.40, modo = "suma" },
	{ id = "delSuelo", base = 0, modo = "suma" }, -- carga que depende de la altura
	{ id = "trasSuelo", base = 0, modo = "suma" },
	{ id = "cda", base = 0.80, modo = "suma" },
	{ id = "aleronCarga", base = 0.03, modo = "suma" }, -- por grado
	{ id = "aleronMax", base = 12, modo = "suma" }, -- grados
	{ id = "aleronBase", base = 0.01, modo = "suma" },
	{ id = "aleronCuad", base = 0.00065, modo = "suma" },
	{ id = "aleronPerdida", base = 16, modo = "suma" }, -- grados
}

local huecos: { Tipos.Hueco } = {
	{
		id = "ciguenal",
		nombre = "Cigüeñal",
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{ id = "largo", nombre = "Carrera larga", datos = { cilindrada = bien(1.09), corte = mal(0.82), pico = neutro(-100) } },
			{ id = "corto", nombre = "Carrera corta", datos = { cilindrada = mal(0.96), corte = bien(1.04), pico = neutro(300) } },
		},
	},
	{
		id = "pistones",
		nombre = "Pistones",
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{ id = "alta", nombre = "Alta compresión", datos = { compresion = bien(0.6), calor = mal(1.1) } },
			{ id = "baja", nombre = "Baja compresión", datos = { compresion = mal(-0.5), calor = bien(0.83) } },
		},
	},
	{
		id = "culata",
		nombre = "Culata",
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{ id = "grande", nombre = "Grandes conductos", datos = { flujo = bien(1.1), pico = neutro(150), caida = mal(0.1) } },
			{ id = "fina", nombre = "Conductos finos", datos = { flujo = mal(0.88), caida = bien(-0.12) } },
		},
	},
	{
		id = "levas",
		nombre = "Árbol de levas",
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{ id = "par", nombre = "De par", datos = { pico = neutro(-300), caida = bien(-0.1), par = bien(1.015) } },
			{ id = "alta", nombre = "De alta", datos = { pico = neutro(350), caida = mal(0.2) } },
		},
	},
	{
		id = "volante",
		nombre = "Volante motor",
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{ id = "ligero", nombre = "Ligero", datos = { inercia = bien(-0.03), kg = bien(-5), patina = mal(1.4) } },
			{ id = "pesado", nombre = "Pesado", datos = { inercia = mal(0.055), kg = mal(7), patina = bien(0.55) } },
		},
	},
	{
		id = "admision",
		nombre = "Admisión",
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{ id = "larga", nombre = "Conductos largos", datos = { pico = neutro(-150), par = bien(1.025), flujo = mal(0.96) } },
			{ id = "corta", nombre = "Conductos cortos", datos = { pico = neutro(150), flujo = bien(1.04), caida = mal(0.05) } },
		},
	},
	{
		id = "filtro",
		nombre = "Filtro de aire",
		pequeno = true,
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{ id = "directo", nombre = "Directo", datos = { flujo = bien(1.08), perdidaPolvo = mal(0.04), kg = bien(-3) } },
			{ id = "elevado", nombre = "Elevado", datos = { flujo = mal(0.96), perdidaPolvo = bien(-0.04), kg = mal(3) } },
		},
	},
	{
		id = "bujias",
		nombre = "Bujías",
		pequeno = true,
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{ id = "frias", nombre = "Frías", datos = { par = mal(0.995), margenBujia = bien(0.21), parBajo = mal(0.97) } },
			{ id = "calientes", nombre = "Calientes", datos = { margenBujia = mal(-0.05), parBajo = bien(1.04) } },
			{ id = "rota", nombre = "Rota", oculta = true, datos = { par = mal(0.70) } },
		},
	},
	{
		id = "escape",
		nombre = "Escape",
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{ id = "libre", nombre = "Libre", datos = { flujo = bien(1.06), pico = neutro(150), caida = mal(0.15), kg = bien(-2) } },
			{ id = "par", nombre = "De par", datos = { flujo = mal(0.97), pico = neutro(-150), caida = bien(-0.12) } },
		},
	},
	{
		id = "radiador",
		nombre = "Radiador",
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{ id = "grande", nombre = "Grande", datos = { refrigeracion = bien(1.1), kg = mal(12), cda = mal(0.045) } },
			{ id = "compacto", nombre = "Compacto", datos = { refrigeracion = mal(0.84), kg = bien(-14) } },
		},
	},
	{
		id = "neumaticos",
		nombre = "Neumáticos",
		piezas = {
			{ id = "serie", nombre = "De serie", neumatico = "serie", datos = {} },
			{ id = "tacos", nombre = "De tacos", neumatico = "tacos", datos = { kg = mal(18) } },
			{ id = "blandos", nombre = "Blandos", neumatico = "blandos", datos = { kg = bien(-3) } },
		},
	},
	{
		id = "final",
		nombre = "Grupo final",
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{ id = "corto", nombre = "Corto", datos = { final = neutro(0.25) } },
			{ id = "largo", nombre = "Largo", datos = { final = neutro(-0.25) } },
		},
	},
	{
		id = "suspension",
		nombre = "Suspensión",
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{ id = "alta", nombre = "Alta", datos = { suspension = neutro(6), rigidez = neutro(0.9) } },
			{ id = "baja", nombre = "Baja", datos = { suspension = neutro(-2.5), rigidez = neutro(1.19) } },
		},
	},
	{
		id = "diferencial",
		nombre = "Diferencial",
		piezas = {
			{ id = "serie", nombre = "Abierto", datos = {} },
			{ id = "autoblocante", nombre = "Autoblocante", datos = { bloqueo = bien(0.3), giro = mal(0.94), kg = mal(6) } },
			{ id = "bloqueado", nombre = "Bloqueado", datos = { bloqueo = bien(1), giro = mal(0.88), kg = mal(9) } },
		},
	},
	{
		id = "aleron",
		nombre = "Alerón",
		piezas = {
			{ id = "serie", nombre = "Bajo", datos = {} },
			{
				id = "alto",
				nombre = "Alto",
				datos = {
					aleronCarga = bien(0.02),
					aleronMax = neutro(8),
					aleronBase = mal(0.03),
					aleronCuad = mal(0.0003),
					kg = mal(13),
				},
			},
			{
				id = "sin",
				nombre = "Sin alerón",
				datos = {
					aleronCarga = neutro(-0.03),
					aleronMax = neutro(-12),
					aleronBase = neutro(-0.01),
					aleronCuad = neutro(-0.0003),
					kg = bien(-5),
				},
			},
		},
	},
	{
		id = "splitter",
		nombre = "Splitter",
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{ id = "largo", nombre = "Largo", datos = { delSuelo = bien(0.55), cda = mal(0.08), kg = mal(10), despeje = mal(-2) } },
			{
				id = "corta",
				nombre = "Defensa corta",
				datos = { delFijo = mal(-0.05), cda = mal(0.05), kg = mal(14), despeje = bien(1.5), refrigeracion = bien(1.01) },
			},
		},
	},
	{
		id = "capo",
		nombre = "Capó",
		pequeno = true,
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{
				id = "salidas",
				nombre = "Con salidas",
				datos = { delFijo = bien(0.05), cda = mal(0.07), refrigeracion = bien(1.05), aleronPerdida = mal(-2) },
			},
			{ id = "liso", nombre = "Liso", datos = { cda = bien(-0.035), kg = bien(-2), refrigeracion = mal(0.93) } },
		},
	},
	{
		id = "bajos",
		nombre = "Bajos",
		piezas = {
			{ id = "serie", nombre = "De serie", datos = {} },
			{
				id = "planos",
				nombre = "Planos",
				datos = {
					delSuelo = bien(0.05),
					trasSuelo = bien(0.2),
					cda = bien(-0.03),
					kg = mal(14),
					refrigeracion = mal(0.97),
					despeje = mal(-2),
				},
			},
			{ id = "protector", nombre = "Protector de acero", datos = { roce = bien(0.5), kg = mal(12) } },
		},
	},
}

return {
	version = 1,
	campos = campos,
	huecos = huecos,
	aleronInicial = 4, -- grados
}
