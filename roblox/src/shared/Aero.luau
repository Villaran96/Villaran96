--!strict
-- Aerodinámica. El túnel de viento, la carrera y la IA llaman a esta misma función.

local Modelo = require("./config/Modelo")
local Tipos = require("./Tipos")

local Aero = {}

-- Coeficientes de carga delantera, trasera y resistencia, y si el alerón está en pérdida.
function Aero.coeficientes(coche: Tipos.Coche): (number, number, number, boolean)
	local suelo = math.clamp(1 - Modelo.sueloPorCm * coche.suspension, Modelo.sueloMin, Modelo.sueloMax)
	local a = coche.aleron
	local exceso = math.max(0, a - coche.aleronPerdida)
	local ala = math.max(0, coche.aleronCarga * (a - exceso) - Modelo.perdidaPorGrado * exceso)
	local delantera = coche.delFijo + coche.delSuelo * suelo + Modelo.repartoAleronDel * ala
	local trasera = coche.trasFijo + coche.trasSuelo * suelo + ala
	local cda = coche.cda + coche.aleronBase + coche.aleronCuad * a * a
	return delantera, trasera, cda, exceso > 0
end

-- Fuerzas a la velocidad v (m/s). `cosPendiente` reduce el peso apoyado en cuesta (1 en llano).
function Aero.fuerzas(coche: Tipos.Coche, v: number, cosPendiente: number?): Tipos.Aero
	local del, tras, cda, enPerdida = Aero.coeficientes(coche)
	local q = Modelo.densidadMedia * v * v
	local delantera = Modelo.exageracion * q * del
	local trasera = Modelo.exageracion * q * tras
	local eje = coche.masa * Modelo.gravedad * (cosPendiente or 1) / 2
	local repartoDel = math.max(0.05, 1 + delantera / eje)
	local repartoTras = math.max(0.05, 1 + trasera / eje)
	local debil, fuerte = math.min(repartoDel, repartoTras), math.max(repartoDel, repartoTras)
	return {
		delantera = delantera,
		trasera = trasera,
		resistencia = q * cda,
		repartoDel = repartoDel,
		repartoTras = repartoTras,
		repartoCurva = Modelo.ejeDebil * debil + (1 - Modelo.ejeDebil) * fuerte,
		balance = repartoDel / repartoTras,
		enPerdida = enPerdida,
	}
end

return Aero
