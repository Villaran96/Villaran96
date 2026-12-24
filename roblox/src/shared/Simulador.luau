--!strict
-- Recorre una pista con un coche y un piloto. La usan la caja negra, la IA y las pruebas.

local Aero = require("./Aero")
local Dinamica = require("./Dinamica")
local Modelo = require("./config/Modelo")
local Pilotos = require("./config/Pilotos")
local Tipos = require("./Tipos")
local Trazado = require("./Trazado")

local Simulador = {}

-- Velocidad máxima en una curva. La carga crece con v², así que se despeja sin iterar.
local function limiteCurva(coche: Tipos.Coche, tramo: Tipos.Tramo, piloto: Tipos.Piloto): number
	if tramo.radio <= 0 then
		return Modelo.velocidadMaxima
	end
	local _, coseno = Dinamica.angulo(tramo.pendiente)
	local aero = Aero.fuerzas(coche, 10, coseno)
	local porV2 = (aero.repartoCurva - 1) / 100
	local giro = coche.giro * (1 - Modelo.giroPorCm * coche.suspension)
	local sinCarga = tramo.radio * Dinamica.agarre(coche, tramo.terreno) * Modelo.gravedad * coseno * giro
	local divisor = 1 - sinCarga * porV2
	if divisor <= 0 then
		return Modelo.velocidadMaxima
	end
	return math.min(Modelo.velocidadMaxima, math.sqrt(sinCarga / divisor) * piloto.curva)
end

-- Perfil que no se puede superar: curvas y frenadas, calculado de meta a salida.
local function limites(coche: Tipos.Coche, tramos: { Tipos.Tramo }, piloto: Tipos.Piloto)
	local n = #tramos
	local curva, frenada, borde = table.create(n, 0), table.create(n, 0), table.create(n + 1, 0)
	borde[n + 1] = Modelo.velocidadMaxima
	for i = n, 1, -1 do
		local tramo = tramos[i]
		curva[i] = limiteCurva(coche, tramo, piloto)
		local v = math.min(curva[i], borde[i + 1])
		local f = Dinamica.fuerzas(
			coche,
			{ v = v * 0.7, temp = Modelo.tempSalida, marcha = 1, pausa = 0, protegido = false },
			tramo
		)
		frenada[i] = math.max(0.5, (f.freno * piloto.freno + f.resistencia) / coche.masa)
		borde[i] = math.min(curva[i], math.sqrt(borde[i + 1] ^ 2 + 2 * frenada[i] * Modelo.pasoTramo))
	end
	return curva, frenada, borde
end

function Simulador.recorrer(
	coche: Tipos.Coche,
	recorrido: Tipos.Recorrido,
	piloto: Tipos.Piloto?,
	salida: Tipos.Estado?
): Tipos.Resultado
	local p = piloto or Pilotos.ideal
	local tramos = recorrido.tramos
	local curva, frenada, borde = limites(coche, tramos, p)
	local e = salida or Dinamica.estadoInicial()
	local t, tempMaxima = 0, e.temp
	local tiempos, velocidades = table.create(#tramos, 0), table.create(#tramos, 0)
	local sectores: { number } = {}

	for i, tramo in tramos do
		local resto = Modelo.pasoTramo
		local inicio = t
		while resto > 1e-6 do
			if t > Modelo.tiempoMaximo then
				return {
					terminado = false,
					tiempo = math.huge,
					tempMaxima = tempMaxima,
					ruta = recorrido.id,
					tiempos = tiempos,
					velocidades = velocidades,
					sectores = sectores,
				}
			end
			local dt = Modelo.dt
			local f = Dinamica.fuerzas(coche, e, tramo, p.traccion)
			local mandos: Tipos.Mandos = { gas = p.gas, freno = 0, ayuda = p.traccion }

			-- no pasar de la velocidad que permite lo que viene
			local quedan = math.max(0, resto - e.v * dt)
			local tope = math.min(curva[i], math.sqrt(borde[i + 1] ^ 2 + 2 * frenada[i] * quedan))
			local pedida = (tope - e.v) / dt * f.masaEfectiva + f.resistencia
			if pedida < 0 then
				mandos.gas = 0
				mandos.freno = math.min(1, -pedida / f.freno)
			elseif pedida < math.min(f.motor * p.gas, f.traccion) then
				mandos.gas = pedida / f.motor
			elseif e.v < 0.1 and math.min(f.motor, f.traccion) <= f.resistencia then
				mandos.gas = 0 -- no puede arrancar: espera a que el motor se enfríe
			end

			local siguiente, metros = Dinamica.avanzar(coche, e, tramo, f, mandos, dt)
			if metros > resto then
				-- termina justo en el borde del tramo
				local a = (siguiente.v - e.v) / dt
				local vBorde = math.sqrt(math.max(0, e.v * e.v + 2 * a * resto))
				dt = math.min(dt, 2 * resto / math.max(1e-6, e.v + vBorde))
				siguiente = Dinamica.avanzar(coche, e, tramo, f, mandos, dt)
				metros = resto
			end
			t += dt
			resto -= metros
			e = siguiente
			tempMaxima = math.max(tempMaxima, e.temp)
		end
		tiempos[i] = t - inicio
		velocidades[i] = e.v
		sectores[tramo.sector] = (sectores[tramo.sector] or 0) + tiempos[i]
	end
	return {
		terminado = true,
		tiempo = t,
		tempMaxima = tempMaxima,
		ruta = recorrido.id,
		tiempos = tiempos,
		velocidades = velocidades,
		sectores = sectores,
	}
end

-- Prueba todas las rutas y devuelve la más rápida para ese coche.
function Simulador.simular(coche: Tipos.Coche, pista: Tipos.Pista, piloto: Tipos.Piloto?): Tipos.Resultado
	local mejor: Tipos.Resultado? = nil
	for _, recorrido in Trazado.recorridos(pista) do
		local r = Simulador.recorrer(coche, recorrido, piloto)
		if not mejor or r.tiempo < mejor.tiempo then
			mejor = r
		end
	end
	return assert(mejor, "pista sin rutas")
end

return Simulador
