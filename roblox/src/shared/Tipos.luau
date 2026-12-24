--!strict
-- Tipos comunes del modelo del coche. Unidades SI salvo donde se indica (cm, CV, °C).

export type Signo = "+" | "-" | "=" -- beneficio, contrapartida, neutro
export type Dato = { valor: number, signo: Signo }
export type Pieza = {
	id: string,
	nombre: string,
	datos: { [string]: Dato },
	neumatico: string?, -- columna de agarre en Terrenos
	oculta: boolean?, -- no se vende ni se elige (bujía rota de la introducción)
}
export type Hueco = { id: string, nombre: string, pequeno: boolean?, piezas: { Pieza } }
export type Campo = { id: string, base: number, modo: "producto" | "suma" }

export type Montada = { pieza: string, grado: number }
export type Ficha = { version: number, piezas: { [string]: Montada }, aleron: number }

-- Ficha ya convertida en números: es lo único que lee la física.
export type Coche = {
	cilindrada: number,
	corte: number,
	compresion: number,
	flujo: number,
	pico: number,
	caida: number,
	par: number,
	parBajo: number,
	margenBujia: number,
	calor: number,
	inercia: number,
	patina: number,
	perdidaPolvo: number,
	refrigeracion: number,
	final: number,
	bloqueo: number,
	giro: number,
	suspension: number,
	despeje: number,
	rigidez: number,
	kg: number,
	roce: number,
	delFijo: number,
	trasFijo: number,
	delSuelo: number,
	trasSuelo: number,
	cda: number,
	aleronCarga: number,
	aleronMax: number,
	aleronBase: number,
	aleronCuad: number,
	aleronPerdida: number,
	-- no salen de sumar piezas
	aleron: number,
	neumatico: string,
	neumaticoGrado: number,
	masa: number,
}

export type Terreno = {
	id: string,
	nombre: string,
	agarre: { [string]: number },
	rodadura: number,
	polvo: number, -- 0..1, cuánto ensucia el filtro
	desequilibrio: number, -- reparto izquierda/derecha: 0 = 50/50, 0,12 = 38/62
	bache: number, -- 0..1
}

export type Recta = {
	largo: number,
	pendiente: number,
	terreno: string,
	radio: number?, -- sin radio es recta
	surco: number?, -- profundidad en cm
}
export type Ruta = { id: string, facil: boolean?, trazado: { Recta } }
export type Sector = { id: string, nombre: string, rutas: { Ruta } }
export type Pista = { id: string, nombre: string, version: number, sectores: { Sector } }

export type Tramo = { pendiente: number, terreno: Terreno, radio: number, surco: number, sector: number }
export type Recorrido = { id: string, facil: boolean, tramos: { Tramo } }

export type Aero = {
	delantera: number, -- N, positivo aprieta contra el suelo
	trasera: number,
	resistencia: number,
	repartoDel: number, -- carga del eje frente a parado: 1 = igual
	repartoTras: number,
	repartoCurva: number, -- carga que cuenta para girar
	balance: number, -- < 0,95 subvira; > 1,05 sobrevira
	enPerdida: boolean,
}
export type Estado = {
	v: number,
	temp: number,
	marcha: number,
	pausa: number, -- segundos que faltan para acabar el cambio de marcha
	protegido: boolean, -- motor recortado por temperatura
}
export type Fuerzas = {
	motor: number, -- N en rueda con gas a fondo
	traccion: number, -- N que admite el suelo a lo largo
	resistencia: number, -- N: cuesta, rodadura, aire y roce
	freno: number,
	masaEfectiva: number,
	potencia: number, -- kW del motor a fondo
	aceleracionLateral: number, -- m/s² máxima en curva
	aero: Aero,
}
export type Mandos = { gas: number, freno: number, ayuda: number? }
export type Piloto = { curva: number, freno: number, traccion: number, gas: number }

export type Resultado = {
	terminado: boolean,
	tiempo: number,
	tempMaxima: number,
	ruta: string,
	tiempos: { number }, -- por tramo de 10 m
	velocidades: { number },
	sectores: { number },
}

return {}
