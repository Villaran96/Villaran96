--!strict
-- Constantes del modelo físico. Único sitio donde viven estos números.

return {
	gravedad = 9.81,
	masaBase = 1150,
	radioRueda = 0.35,
	rendimiento = 0.85,

	-- motor
	litros = 2.0,
	parBase = 180, -- Nm con 2 litros
	parPorCompresion = 0.04,
	caidaAlta = 0.9, -- caída de par por encima del pico
	formaMinima = 0.2,
	aire = 11400, -- Q
	rpmCorte = 6200,
	rpmEmbrague = 2000,
	rpmBajo = 2500, -- por debajo actúa parBajo
	suavizadoBajo = 500, -- rpm de transición para que no haya escalón
	suavizadoCorte = 0.02,
	picadoCompresion = 0.14,
	picadoTemp = 0.04,
	tempPicado = 95,
	perdidaPicado = 0.5,
	minimoPicado = 0.75,

	-- transmisión
	marchas = { 3.0, 1.9, 1.3, 1.0 },
	pausaCambio = 0.3,
	margenReducir = 1.2, -- reduce si la marcha corta empuja un 20 % más
	rpmReducir = 0.85, -- y si tras reducir no queda cerca del corte
	perdidaPatinar = 0.2,

	-- temperatura
	tempSalida = 80,
	tempAire = 25,
	calorPorKW = 0.9,
	enfriamiento = 0.4,
	enfriamientoParado = 0.5,
	velocidadEnfriar = 15,
	inerciaTermica = 30,
	tempProteccion = 115,
	tempRecupera = 105,
	parProteccion = 0.6,

	-- suelo
	despejeBase = 22, -- cm
	rocePorCm = 45, -- N por cada cm de surco que supera la altura libre
	roceMaximo = 1000,
	bacheRigidez = 0.12, -- agarre que se pierde con bache 1 y rigidez 1
	giroPorCm = 0.01, -- el coche alto se inclina y gira peor

	-- aerodinámica
	densidadMedia = 0.6, -- 0,5 · 1,2 kg/m³
	exageracion = 2.5,
	sueloPorCm = 0.05,
	sueloMin = 0.6,
	sueloMax = 1.3,
	ejeDebil = 0.8, -- cuánto manda en curva el eje con menos carga; el otro, el resto
	repartoAleronDel = -0.10, -- la carga trasera levanta algo el morro
	perdidaPorGrado = 0.10,
	balanceMin = 0.95, -- zona verde del túnel
	balanceMax = 1.05,

	-- grados
	gradoMax = 3,
	gradoBeneficio = 0.25,
	gradoContra = 0.20,
	gradoPar = 0.01, -- par por grado si la pieza no tiene beneficio puro

	-- simulación
	pasoTramo = 10, -- m
	dt = 0.1, -- s
	velocidadMaxima = 70,
	tiempoMaximo = 900,
}
