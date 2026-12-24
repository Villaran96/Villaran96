--!strict
-- Convierte una pista (datos) en recorridos de tramos de 10 m, uno por combinación de rutas.

local Modelo = require("./config/Modelo")
local Terrenos = require("./config/Terrenos")
local Tipos = require("./Tipos")

local Trazado = {}

local function agregar(tramos: { Tipos.Tramo }, ruta: Tipos.Ruta, sector: number)
	for _, r in ruta.trazado do
		local terreno = assert(Terrenos[r.terreno], `Terreno desconocido: {r.terreno}`)
		for _ = 1, math.max(1, math.round(r.largo / Modelo.pasoTramo)) do
			table.insert(tramos, {
				pendiente = r.pendiente,
				terreno = terreno,
				radio = r.radio or 0,
				surco = r.surco or 0,
				sector = sector,
			})
		end
	end
end

-- El primer recorrido es siempre el fácil.
function Trazado.recorridos(pista: Tipos.Pista): { Tipos.Recorrido }
	local lista: { Tipos.Recorrido } = { { id = "", facil = true, tramos = {} } }
	for i, sector in pista.sectores do
		local rutas = table.clone(sector.rutas)
		table.sort(rutas, function(a, b)
			return a.facil == true and b.facil ~= true
		end)
		local siguiente: { Tipos.Recorrido } = {}
		for _, ruta in rutas do
			for _, previo in lista do
				local tramos = table.clone(previo.tramos)
				agregar(tramos, ruta, i)
				table.insert(siguiente, {
					id = if #rutas == 1 then previo.id elseif previo.id == "" then ruta.id else `{previo.id}+{ruta.id}`,
					facil = previo.facil and (#rutas == 1 or ruta.facil == true),
					tramos = tramos,
				})
			end
		end
		lista = siguiente
	end
	return lista
end

return Trazado
