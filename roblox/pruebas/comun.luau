--!strict
-- Montajes de referencia y utilidades compartidas por los scripts de esta carpeta (lune).

local Ficha = require("../src/shared/Ficha")
local Piezas = require("../src/shared/config/Piezas")
local Pistas = require("../src/shared/config/Pistas")
local Tipos = require("../src/shared/Tipos")

local comun = {}

comun.pistas = { Pistas.lenta, Pistas.mixta, Pistas.rapida }
comun.montana = Pistas.montana

function comun.serie(): Tipos.Ficha
	return Ficha.nueva()
end
function comun.trepador(): Tipos.Ficha
	return Ficha.nueva({
		ciguenal = "largo",
		levas = "par",
		escape = "par",
		admision = "larga",
		culata = "fina",
		bujias = "calientes",
	})
end
function comun.revolucionado(): Tipos.Ficha
	return Ficha.nueva({
		ciguenal = "corto",
		pistones = "alta",
		culata = "grande",
		levas = "alta",
		admision = "corta",
		filtro = "directo",
		bujias = "frias",
		escape = "libre",
	})
end

export type Variante = { hueco: string, pieza: string, minimo: number }

-- Las 36 variantes con el efecto mínimo que pide el diseño, en segundos.
function comun.variantes(): { Variante }
	local lista = {}
	for _, hueco in Piezas.huecos do
		for _, pieza in hueco.piezas do
			if pieza.id ~= "serie" and not pieza.oculta then
				table.insert(lista, {
					hueco = hueco.id,
					pieza = pieza.id,
					minimo = if hueco.pequeno then 0.15 else 0.4,
				})
			end
		end
	end
	return lista
end

function comun.describir(ficha: Tipos.Ficha): string
	local partes = {}
	for _, hueco in Piezas.huecos do
		local id = ficha.piezas[hueco.id].pieza
		if id ~= "serie" then
			table.insert(partes, `{hueco.id} {id}`)
		end
	end
	return `{table.concat(partes, ", ")}; alerón a {ficha.aleron}°`
end

-- Comprobaciones: cuenta fallos y sigue, para verlos todos de una vez.
local fallos, total = 0, 0
function comun.comprobar(nombre: string, bien: boolean, detalle: string?)
	total += 1
	if not bien then
		fallos += 1
	end
	print(`{if bien then "  ok    " else "  FALLA "}{nombre}{if detalle then ` ({detalle})` else ""}`)
end
function comun.cerca(nombre: string, valor: number, esperado: number, margen: number)
	local bien = math.abs(valor - esperado) <= math.abs(esperado) * margen
	comun.comprobar(nombre, bien, string.format("%.3g, esperado %.3g", valor, esperado))
end
function comun.resumen(): number
	print(`\n{total - fallos} de {total} comprobaciones correctas`)
	return fallos
end

return comun
