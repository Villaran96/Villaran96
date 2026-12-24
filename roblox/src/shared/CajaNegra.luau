--!strict
-- Reparte el tiempo perdido entre «coche» y «manos» y estima cuánto daría cada pieza al ritmo real
-- del jugador. Todo es una estimación y así se debe mostrar.

local Ficha = require("./Ficha")
local Montaje = require("./Montaje")
local Simulador = require("./Simulador")
local Tipos = require("./Tipos")

local CajaNegra = {}

export type Consejo = {
	cambio: Montaje.Cambio,
	gana: number, -- segundos; negativo si empeora
	sector: number, -- sector donde más se nota
}
export type Informe = {
	ideal: number,
	manos: number, -- tiempo real menos ideal con este coche
	coche: number, -- ideal con este coche menos ideal con lo mejor que ya tiene
	consejos: { Consejo }, -- de más a menos ganancia
}

local DESTREZA_MIN, DESTREZA_MAX = 0.3, 1.1

-- `tiempos` son los segundos del jugador en cada tramo de 10 m del recorrido que siguió.
function CajaNegra.analizar(
	ficha: Tipos.Ficha,
	recorrido: Tipos.Recorrido,
	tiempos: { number },
	disponibles: { Montaje.Poseida },
	gradoMaximo: number?
): Informe
	assert(#tiempos == #recorrido.tramos, "faltan tramos")
	local function ideal(f: Tipos.Ficha): Tipos.Resultado
		return Simulador.recorrer(Ficha.aCoche(f, gradoMaximo), recorrido)
	end

	local actual = ideal(ficha)
	local destreza, real = table.create(#tiempos, 0), 0
	for i, t in tiempos do
		destreza[i] = math.clamp(actual.tiempos[i] / math.max(t, 1e-3), DESTREZA_MIN, DESTREZA_MAX)
		real += t
	end

	local consejos: { Consejo } = {}
	for _, cambio in Montaje.cambios(ficha, disponibles) do
		local nuevo = ideal(Montaje.aplicar(ficha, cambio))
		if nuevo.terminado then
			local gana = 0
			local porSector: { number } = {}
			for i, tramo in recorrido.tramos do
				local d = (actual.tiempos[i] - nuevo.tiempos[i]) / destreza[i]
				gana += d
				porSector[tramo.sector] = (porSector[tramo.sector] or 0) + d
			end
			local sector = 1
			for i, d in porSector do
				if d > porSector[sector] then
					sector = i
				end
			end
			table.insert(consejos, { cambio = cambio, gana = gana, sector = sector })
		end
	end
	table.sort(consejos, function(a: Consejo, b: Consejo)
		return a.gana > b.gana
	end)

	local _, mejor = Montaje.mejorar(ficha, disponibles, function(f)
		return ideal(f).tiempo
	end, 2)
	return {
		ideal = actual.tiempo,
		manos = real - actual.tiempo,
		coche = actual.tiempo - mejor,
		consejos = consejos,
	}
end

return CajaNegra
