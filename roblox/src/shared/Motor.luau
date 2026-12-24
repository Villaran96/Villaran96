--!strict
-- Par, potencia y calor del motor.

local Modelo = require("./config/Modelo")
local Tipos = require("./Tipos")

local Motor = {}

function Motor.rpmCorte(coche: Tipos.Coche): number
	return Modelo.rpmCorte * coche.corte
end

-- 0 = sin picado. Resta par y suena a petardeo.
function Motor.picado(coche: Tipos.Coche, temp: number): number
	local presion = Modelo.picadoCompresion * coche.compresion
	local calor = Modelo.picadoTemp * math.max(0, temp - Modelo.tempPicado)
	return math.max(0, presion + calor - coche.margenBujia)
end

-- Par en Nm. `polvo` (0..1) sale del terreno; `protegido`, del estado del motor.
function Motor.par(coche: Tipos.Coche, n: number, temp: number, polvo: number, protegido: boolean): number
	local corte = Modelo.rpmCorte * coche.corte
	if n >= corte or n <= 0 then
		return 0
	end
	local litros = Modelo.litros * coche.cilindrada
	local x = n / coche.pico - 1
	local caida = if x < 0 then coche.caida else Modelo.caidaAlta
	local forma = math.max(Modelo.formaMinima, 1 - caida * x * x)
	local aire = math.min(1, Modelo.aire * coche.flujo / (litros * n))
	local detonacion = math.max(Modelo.minimoPicado, 1 - Modelo.perdidaPicado * Motor.picado(coche, temp))
	local bajo = math.clamp((Modelo.rpmBajo + Modelo.suavizadoBajo - n) / Modelo.suavizadoBajo, 0, 1)

	local par = Modelo.parBase * (litros / Modelo.litros) * (1 + Modelo.parPorCompresion * coche.compresion)
	par *= coche.par * (1 + (coche.parBajo - 1) * bajo) * (1 - coche.perdidaPolvo * polvo)
	par *= forma * aire * detonacion
	par *= math.min(1, (corte - n) / (corte * Modelo.suavizadoCorte))
	return if protegido then par * Modelo.parProteccion else par
end

function Motor.kW(par: number, n: number): number
	return par * n / 9549
end

-- Potencia máxima en CV y sus rpm, con motor a temperatura de salida y filtro limpio.
function Motor.potenciaMaxima(coche: Tipos.Coche): (number, number)
	local mejor, rpm = 0, 0
	for n = 1000, math.floor(Motor.rpmCorte(coche)), 20 do
		local cv = Motor.par(coche, n, Modelo.tempSalida, 0, false) * n / 7024
		if cv > mejor then
			mejor, rpm = cv, n
		end
	end
	return mejor, rpm
end

function Motor.parMaximo(coche: Tipos.Coche): (number, number)
	local mejor, rpm = 0, 0
	for n = 1000, math.floor(Motor.rpmCorte(coche)), 20 do
		local par = Motor.par(coche, n, Modelo.tempSalida, 0, false)
		if par > mejor then
			mejor, rpm = par, n
		end
	end
	return mejor, rpm
end

-- Grados por segundo que sube (o baja) la temperatura.
function Motor.calentamiento(coche: Tipos.Coche, kW: number, v: number, temp: number): number
	local entra = Modelo.calorPorKW * kW * coche.calor
	local viento = Modelo.enfriamientoParado + v / Modelo.velocidadEnfriar
	local sale = Modelo.enfriamiento * coche.refrigeracion * viento * (temp - Modelo.tempAire)
	return (entra - sale) / Modelo.inerciaTermica
end

return Motor
