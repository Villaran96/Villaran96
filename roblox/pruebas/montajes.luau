--!strict
-- Mejor montaje por pista y equilibrio entre coche y manos.
-- Desde roblox/: lune run pruebas/montajes.luau

local process = require("@lune/process")

local Categoria = require("../src/shared/Categoria")
local comun = require("./comun")
local Ficha = require("../src/shared/Ficha")
local Montaje = require("../src/shared/Montaje")
local Piezas = require("../src/shared/config/Piezas")
local Pilotos = require("../src/shared/config/Pilotos")
local Simulador = require("../src/shared/Simulador")
local Tipos = require("../src/shared/Tipos")
local Trazado = require("../src/shared/Trazado")

local comprobar = comun.comprobar
local disponibles = Montaje.catalogo(1)

-- Varias salidas, para no quedarse en un óptimo local.
local salidas = {
	comun.serie(),
	comun.trepador(),
	comun.revolucionado(),
	Ficha.nueva({ aleron = "alto", splitter = "largo", bajos = "planos", diferencial = "autoblocante" }, 12),
}

-- Cambia unas pocas piezas al azar para escapar de un óptimo local.
local function sacudir(ficha: Tipos.Ficha): Tipos.Ficha
	for _ = 1, 5 do
		local cambios = Montaje.cambios(ficha, disponibles)
		ficha = Montaje.aplicar(ficha, cambios[math.random(#cambios)])
	end
	return ficha
end

-- limite: CV/t máximos. Cada piloto tiene su mejor coche: quien frena antes aprovecha otras piezas.
local SACUDIDAS = 5
local function mejorMontaje(
	pista: Tipos.Pista,
	limite: number,
	piloto: Tipos.Piloto,
	conocido: Tipos.Ficha?
): (Tipos.Ficha, number)
	math.randomseed(96)
	local mejor, tiempo = comun.serie(), math.huge
	for _, recorrido in Trazado.recorridos(pista) do
		local function coste(f: Tipos.Ficha): number
			local coche = Ficha.aCoche(f)
			if limite < math.huge and Categoria.cvPorTonelada(coche) > limite then
				return math.huge
			end
			return Simulador.recorrer(coche, recorrido, piloto).tiempo
		end
		local suya, tSuya = comun.serie(), math.huge
		if conocido then
			suya, tSuya = Montaje.mejorar(conocido, disponibles, coste, 3)
		end
		for i = 1, #salidas + SACUDIDAS do
			local ficha, t = Montaje.mejorar(salidas[i] or sacudir(suya), disponibles, coste, 3)
			if t < tSuya then
				suya, tSuya = ficha, t
			end
		end
		if tSuya < tiempo then
			mejor, tiempo = suya, tSuya
		end
	end
	return mejor, tiempo
end

local function clave(ficha: Tipos.Ficha): string
	return comun.describir(ficha)
end

local function repetidas(fichas: { Tipos.Ficha }): { string }
	local lista = {}
	for _, hueco in Piezas.huecos do
		local id = fichas[1].piezas[hueco.id].pieza
		if id ~= "serie" and fichas[2].piezas[hueco.id].pieza == id and fichas[3].piezas[hueco.id].pieza == id then
			table.insert(lista, `{hueco.id} {id}`)
		end
	end
	return lista
end

local serie = Ficha.aCoche(comun.serie())
local topeC: { Tipos.Ficha } = {}
for _, caso in { { nombre = "Categoría C (115 CV/t)", limite = 115 }, { nombre = "Sin límite de potencia", limite = math.huge } } do
	print(`\n{caso.nombre}, grado 1`)
	local tope: { Tipos.Ficha } = {}
	local mejoraMedia = 0
	local angulos: { number } = {}
	for i, pista in comun.pistas do
		local ficha, t = mejorMontaje(pista, caso.limite, Pilotos.ideal, topeC[i])
		local base = Simulador.simular(serie, pista).tiempo
		tope[i] = ficha
		topeC[i] = topeC[i] or ficha
		angulos[i] = ficha.aleron
		mejoraMedia += (1 - t / base) * 100 / #comun.pistas
		print(
			string.format(
				"  %-7s %.2f s, un %.1f %% menos que Serie (%.2f), %.0f CV/t",
				pista.id,
				t,
				(1 - t / base) * 100,
				base,
				Categoria.cvPorTonelada(Ficha.aCoche(ficha))
			)
		)
		print(`          {comun.describir(ficha)}`)
	end
	comprobar(
		"Los tres mejores montajes son distintos",
		clave(tope[1]) ~= clave(tope[2]) and clave(tope[2]) ~= clave(tope[3]) and clave(tope[1]) ~= clave(tope[3])
	)
	local r = repetidas(tope)
	print(`  Piezas presentes en los tres (información): {if #r > 0 then table.concat(r, ", ") else "ninguna"}`)
	comprobar(
		"El alerón ideal cambia al menos 4° entre pistas",
		math.max(table.unpack(angulos)) - math.min(table.unpack(angulos)) >= 4,
		`{table.concat(angulos, "°, ")}°`
	)
	comprobar("Tope frente a serie: 6 % (se acepta de 5 a 7)", mejoraMedia >= 5 and mejoraMedia <= 7, string.format("media %.1f %%", mejoraMedia))
end

print("\nCoche y manos (categoría C)")
-- Supuesto: cada carrera de un mismo piloto varía un 3,5 % (desviación típica).
local VARIACION = 0.035
local function normal(x: number): number
	-- distribución normal acumulada, aproximación de Abramowitz y Stegun 7.1.26
	local z = math.abs(x) / math.sqrt(2)
	local k = 1 / (1 + 0.3275911 * z)
	local e = 1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * math.exp(-z * z)
	return if x >= 0 then (1 + e) / 2 else (1 - e) / 2
end
local manos, piezas, gana = 0, 0, { 0, 0, 0 }
for _, pista in comun.pistas do
	local n = #comun.pistas
	local es = Simulador.simular(serie, pista, Pilotos.experto).tiempo
	local ms = Simulador.simular(serie, pista, Pilotos.medio).tiempo
	local _, et = mejorMontaje(pista, 115, Pilotos.experto)
	local _, mt = mejorMontaje(pista, 115, Pilotos.medio)
	local function probabilidad(a: number, b: number): number
		return normal((b - a) / (VARIACION * math.sqrt(a * a + b * b)))
	end
	manos += (1 - es / ms) * 100 / n
	piezas += (2 - et / es - mt / ms) / 2 * 100 / n
	gana[1] += probabilidad(es, mt) / n
	gana[2] += (probabilidad(et, es) + probabilidad(mt, ms)) / 2 / n
	gana[3] += probabilidad(et, ms) / n
	print(string.format("  %-7s experto/serie %.1f  medio/serie %.1f  experto/tope %.1f  medio/tope %.1f", pista.id, es, ms, et, mt))
end
comprobar("Tope frente a serie, mismo piloto: 6 % (se acepta de 5 a 7)", piezas >= 5 and piezas <= 7, string.format("media %.1f %%", piezas))
comprobar("Experto frente a medio: 12 % (se acepta de 10 a 14)", manos >= 10 and manos <= 14, string.format("media %.1f %%", manos))
comprobar("Experto con serie gana a medio con tope: 75 %", gana[1] >= 0.75, string.format("%.0f %%", gana[1] * 100))
comprobar("A igual habilidad gana el tope: 85 %", gana[2] >= 0.85, string.format("%.0f %%", gana[2] * 100))
comprobar("Experto con tope gana a medio con serie: 95 %", gana[3] >= 0.95, string.format("%.0f %%", gana[3] * 100))
print(string.format("  Reloj: %.0f s", os.clock()))

if comun.resumen() > 0 then
	process.exit(1)
end
