--!strict
-- Cambios posibles sobre una ficha y búsqueda del mejor montaje para una pista.

local Ficha = require("./Ficha")
local Piezas = require("./config/Piezas")
local Tipos = require("./Tipos")

export type Cambio = { hueco: string, pieza: string, grado: number, aleron: number }
export type Poseida = { hueco: string, pieza: string, grado: number }

local Montaje = {}

local PASO_ALERON = 2 -- grados

-- Todo el catálogo a un grado; en el juego se pasa lo que tiene el jugador.
function Montaje.catalogo(grado: number?): { Poseida }
	local lista = {}
	for _, hueco in Piezas.huecos do
		for _, pieza in hueco.piezas do
			if not pieza.oculta then
				table.insert(lista, { hueco = hueco.id, pieza = pieza.id, grado = grado or 1 })
			end
		end
	end
	return lista
end

function Montaje.aplicar(ficha: Tipos.Ficha, c: Cambio): Tipos.Ficha
	return Ficha.conAleron(Ficha.con(ficha, c.hueco, c.pieza, c.grado), c.aleron)
end

-- Cambios de una sola cosa: otra pieza (con el mismo ángulo si cabe) u otro ángulo de alerón.
function Montaje.cambios(ficha: Tipos.Ficha, disponibles: { Poseida }): { Cambio }
	local lista: { Cambio } = {}
	for _, p in disponibles do
		local puesta = ficha.piezas[p.hueco]
		if puesta.pieza ~= p.pieza or puesta.grado ~= p.grado then
			local maximo = Ficha.aCoche(Ficha.con(ficha, p.hueco, p.pieza, p.grado)).aleronMax
			table.insert(lista, {
				hueco = p.hueco,
				pieza = p.pieza,
				grado = p.grado,
				aleron = math.min(ficha.aleron, maximo),
			})
		end
	end
	local ala = ficha.piezas.aleron
	for angulo = 0, Ficha.aCoche(ficha).aleronMax, PASO_ALERON do
		if angulo ~= ficha.aleron then
			table.insert(lista, { hueco = "aleron", pieza = ala.pieza, grado = ala.grado, aleron = angulo })
		end
	end
	return lista
end

-- Mejora la ficha hueco a hueco hasta que ningún cambio suelto ayuda. `coste` devuelve segundos
-- (math.huge si no vale). Es un óptimo local: para buscar el mejor de verdad, partir de varias.
function Montaje.mejorar(
	inicial: Tipos.Ficha,
	disponibles: { Poseida },
	coste: (Tipos.Ficha) -> number,
	pasadas: number?
): (Tipos.Ficha, number)
	local ficha, mejor = inicial, coste(inicial)
	for _ = 1, pasadas or 5 do
		local antes = mejor
		for _, hueco in Piezas.huecos do
			local base = ficha
			for _, c in Montaje.cambios(base, disponibles) do
				if c.hueco == hueco.id then
					local prueba = Montaje.aplicar(base, c)
					local t = coste(prueba)
					if t < mejor then
						ficha, mejor = prueba, t
					end
				end
			end
		end
		if mejor == antes then
			break
		end
	end
	return ficha, mejor
end

return Montaje
