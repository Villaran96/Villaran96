--!strict
-- Un instante del coche: fuerzas y paso de tiempo. No sabe de pistas ni de Roblox.

local Aero = require("./Aero")
local Modelo = require("./config/Modelo")
local Motor = require("./Motor")
local Tipos = require("./Tipos")

local Dinamica = {}

local RPM_POR_RAD = 60 / (2 * math.pi)

function Dinamica.estadoInicial(v: number?): Tipos.Estado
	return { v = v or 0, temp = Modelo.tempSalida, marcha = 1, pausa = 0, protegido = false }
end

function Dinamica.alturaLibre(coche: Tipos.Coche): number
	return Modelo.despejeBase + coche.suspension + coche.despeje
end

-- μ del neumático montado. Los grados agrandan sus ventajas y reducen sus defectos.
function Dinamica.agarre(coche: Tipos.Coche, terreno: Tipos.Terreno): number
	local serie = terreno.agarre.serie
	local d = terreno.agarre[coche.neumatico] - serie
	local g = coche.neumaticoGrado - 1
	local mu = serie + d * (if d > 0 then 1 + Modelo.gradoBeneficio * g else 1 - Modelo.gradoContra * g)
	return mu * (1 - Modelo.bacheRigidez * terreno.bache * coche.rigidez)
end

-- Seno y coseno de una pendiente en tanto por uno.
function Dinamica.angulo(pendiente: number): (number, number)
	local h = math.sqrt(1 + pendiente * pendiente)
	return pendiente / h, 1 / h
end

local function rpm(coche: Tipos.Coche, v: number, marcha: number): number
	return v * Modelo.marchas[marcha] * coche.final / Modelo.radioRueda * RPM_POR_RAD
end

local function empuje(coche: Tipos.Coche, e: Tipos.Estado, polvo: number, marcha: number): (number, number)
	local relacion = Modelo.marchas[marcha] * coche.final / Modelo.radioRueda
	local n = math.max(rpm(coche, e.v, marcha), Modelo.rpmEmbrague)
	local par = Motor.par(coche, n, e.temp, polvo, e.protegido)
	return par * relacion * Modelo.rendimiento, Motor.kW(par, n)
end

-- Fuerzas con gas a fondo en la marcha actual.
function Dinamica.fuerzas(
	coche: Tipos.Coche,
	e: Tipos.Estado,
	tramo: Tipos.Tramo,
	ayuda: number?
): Tipos.Fuerzas
	local terreno = tramo.terreno
	local seno, coseno = Dinamica.angulo(tramo.pendiente)
	local aero = Aero.fuerzas(coche, e.v, coseno)
	local peso = coche.masa * Modelo.gravedad
	local mu = Dinamica.agarre(coche, terreno)

	-- curva: manda el eje más débil y el coche alto se inclina más
	local giro = coche.giro * (1 - Modelo.giroPorCm * coche.suspension)
	local lateral = mu * Modelo.gravedad * coseno * giro * aero.repartoCurva
	local usoLateral = if tramo.radio > 0 then math.min(1, e.v * e.v / tramo.radio / lateral) else 0

	-- tracción: el diferencial abierto se queda con la rueda que menos agarra
	local apoyo = math.max(0, peso * coseno + aero.delantera + aero.trasera)
	local lado = 2 * terreno.desequilibrio * coche.rigidez * (1 - coche.bloqueo)
	local agarreTotal = mu * apoyo * math.sqrt(1 - usoLateral * usoLateral)
	local traccion = agarreTotal * (1 - math.min(1, lado))
	if ayuda then
		traccion *= 1 - (1 - ayuda) * coche.patina
	end

	local exceso = tramo.surco - Dinamica.alturaLibre(coche)
	local roce = math.clamp(exceso * Modelo.rocePorCm, 0, Modelo.roceMaximo) * coche.roce
	local resistencia = peso * (seno + terreno.rodadura * coseno) + aero.resistencia + roce

	local motor, potencia = empuje(coche, e, terreno.polvo, e.marcha)
	local relacion = Modelo.marchas[e.marcha] * coche.final / Modelo.radioRueda
	return {
		motor = motor,
		traccion = traccion,
		resistencia = resistencia,
		freno = agarreTotal,
		masaEfectiva = coche.masa + coche.inercia * relacion * relacion,
		potencia = potencia,
		aceleracionLateral = lateral,
		aero = aero,
	}
end

-- Cambio automático: marcha que conviene ahora. Subir exige que la larga empuje más que la actual y
-- que siga ganando a la resistencia tras la pausa; así no cambia de más en cuesta.
function Dinamica.marchaIdeal(coche: Tipos.Coche, e: Tipos.Estado, tramo: Tipos.Tramo, f: Tipos.Fuerzas): number
	local m, polvo = e.marcha, tramo.terreno.polvo
	local actual = math.min(f.motor, f.traccion)
	if m < #Modelo.marchas then
		local larga = math.min((empuje(coche, e, polvo, m + 1)), f.traccion)
		if larga > actual and larga > f.resistencia then
			local tras = table.clone(e)
			tras.v = math.max(0, e.v - f.resistencia / coche.masa * Modelo.pausaCambio)
			if (empuje(coche, tras, polvo, m + 1)) > f.resistencia then
				return m + 1
			end
		end
	end
	if m > 1 and rpm(coche, e.v, m - 1) < Motor.rpmCorte(coche) * Modelo.rpmReducir then
		local corta = math.min((empuje(coche, e, polvo, m - 1)), f.traccion)
		if corta > actual * Modelo.margenReducir then
			return m - 1
		end
	end
	return m
end

-- Avanza dt segundos con unas fuerzas ya calculadas. Devuelve el estado nuevo y los metros.
function Dinamica.avanzar(
	coche: Tipos.Coche,
	e: Tipos.Estado,
	tramo: Tipos.Tramo,
	f: Tipos.Fuerzas,
	mandos: Tipos.Mandos,
	dt: number
): (Tipos.Estado, number)
	local gas = math.clamp(mandos.gas, 0, 1)
	local marcha, pausa = e.marcha, e.pausa
	if pausa == 0 then
		marcha = Dinamica.marchaIdeal(coche, e, tramo, f)
		if marcha ~= e.marcha then
			pausa = Modelo.pausaCambio
		end
	end
	local parado = math.min(pausa, dt) / dt -- parte del paso sin empuje por el cambio
	local fuerza = f.motor * gas
	if fuerza > f.traccion then
		-- con ayuda el motor se recorta; sin ella las ruedas patinan
		fuerza = if mandos.ayuda then f.traccion else f.traccion * (1 - Modelo.perdidaPatinar * coche.patina)
	end
	local usado = if f.motor > 0 then math.min(gas, fuerza / f.motor) else 0
	local neta = fuerza * (1 - parado) - f.resistencia - f.freno * math.clamp(mandos.freno, 0, 1)
	local v = math.max(0, e.v + neta / f.masaEfectiva * dt)
	local kW = f.potencia * usado * (1 - parado)
	local temp = e.temp + Motor.calentamiento(coche, kW, e.v, e.temp) * dt

	return {
		v = v,
		temp = temp,
		marcha = marcha,
		pausa = math.max(0, pausa - dt),
		protegido = if e.protegido then temp > Modelo.tempRecupera else temp > Modelo.tempProteccion,
	},
		(e.v + v) / 2 * dt
end

-- Paso completo a partir de los mandos: lo que usará la conducción real.
function Dinamica.paso(
	coche: Tipos.Coche,
	e: Tipos.Estado,
	tramo: Tipos.Tramo,
	mandos: Tipos.Mandos,
	dt: number
): (Tipos.Estado, number)
	return Dinamica.avanzar(coche, e, tramo, Dinamica.fuerzas(coche, e, tramo, mandos.ayuda), mandos, dt)
end

return Dinamica
