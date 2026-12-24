--!strict
-- Genera export/modelo.json: datos del modelo y casos entrada → salida para comprobar otra
-- implementación (la versión web). Desde roblox/: lune run pruebas/exportar.luau

local fs = require("@lune/fs")
local serde = require("@lune/serde")

local Aero = require("../src/shared/Aero")
local Categoria = require("../src/shared/Categoria")
local Categorias = require("../src/shared/config/Categorias")
local comun = require("./comun")
local Dinamica = require("../src/shared/Dinamica")
local Ficha = require("../src/shared/Ficha")
local Modelo = require("../src/shared/config/Modelo")
local Motor = require("../src/shared/Motor")
local Piezas = require("../src/shared/config/Piezas")
local Pilotos = require("../src/shared/config/Pilotos")
local Pistas = require("../src/shared/config/Pistas")
local Simulador = require("../src/shared/Simulador")
local Terrenos = require("../src/shared/config/Terrenos")
local Tipos = require("../src/shared/Tipos")

math.randomseed(96)

local function entre(a: number, b: number): number
	-- dos decimales: el JSON queda legible y se lee igual en cualquier lenguaje
	return math.round((a + (b - a) * math.random()) * 100) / 100
end
local function uno<T>(lista: { T }): T
	return lista[math.random(#lista)]
end

local function fichaAlAzar(): Tipos.Ficha
	local ficha = Ficha.nueva(nil, 0)
	for _, hueco in Piezas.huecos do
		ficha.piezas[hueco.id] = { pieza = hueco.piezas[math.random(3)].id, grado = math.random(3) }
	end
	return Ficha.conAleron(ficha, math.random(0, Ficha.aCoche(ficha).aleronMax))
end

local casos: { { tipo: string, entrada: any, salida: any } } = {}
local function caso(tipo: string, entrada: any, salida: any)
	table.insert(casos, { tipo = tipo, entrada = entrada, salida = salida })
end

local fijas = {
	comun.serie(),
	comun.trepador(),
	comun.revolucionado(),
	Ficha.nueva({ bujias = "rota" }),
	Ficha.nueva({ aleron = "alto", splitter = "largo", bajos = "planos" }, 12),
}

for i = 1, 25 do
	local ficha = fijas[i] or fichaAlAzar()
	local tope = if i % 5 == 0 then 1 else 3
	local coche = Ficha.aCoche(ficha, tope)
	caso("coche", { ficha = ficha, gradoMaximo = tope }, {
		coche = coche,
		cvPorTonelada = Categoria.cvPorTonelada(coche),
		categoria = Categoria.deFicha(ficha),
	})
end
for i = 1, 50 do
	local ficha = fijas[i] or fichaAlAzar()
	local n, temp, polvo, protegido = math.random(8, 75) * 100, entre(80, 118), entre(0, 1), i % 7 == 0
	caso(
		"par",
		{ ficha = ficha, n = n, temp = temp, polvo = polvo, protegido = protegido },
		{ par = Motor.par(Ficha.aCoche(ficha), n, temp, polvo, protegido) }
	)
end
for i = 1, 40 do
	local ficha, v = fijas[i] or fichaAlAzar(), if i <= #fijas then 33 else entre(0, 45)
	caso("aero", { ficha = ficha, v = v }, { aero = Aero.fuerzas(Ficha.aCoche(ficha), v) })
end
for i = 1, 45 do
	local ficha = fijas[i] or fichaAlAzar()
	local tramo = {
		pendiente = entre(-0.1, 0.4),
		terreno = uno({ "tierra", "grava", "barro", "roca" }),
		radio = uno({ 0, 0, 8, 25, 120 }),
		surco = uno({ 0, 0, 20, 25 }),
	}
	local estado: Tipos.Estado = {
		v = entre(0, 30),
		temp = entre(80, 118),
		marcha = math.random(1, 4),
		pausa = uno({ 0, 0, 0.25 }),
		protegido = i % 9 == 0,
	}
	local mandos: Tipos.Mandos = { gas = entre(0, 1), freno = uno({ 0, 0, entre(0, 1) }), ayuda = uno({ 0.9, 0.9, nil :: any }) }
	local real: Tipos.Tramo = {
		pendiente = tramo.pendiente,
		terreno = Terrenos[tramo.terreno],
		radio = tramo.radio,
		surco = tramo.surco,
		sector = 1,
	}
	local coche = Ficha.aCoche(ficha)
	local siguiente, metros = Dinamica.paso(coche, estado, real, mandos, 0.1)
	caso(
		"paso",
		{ ficha = ficha, estado = estado, tramo = tramo, mandos = mandos, dt = 0.1 },
		{ fuerzas = Dinamica.fuerzas(coche, estado, real, mandos.ayuda), estado = siguiente, metros = metros }
	)
end
local nombres = { "lenta", "mixta", "rapida", "montana" }
local pilotos = { "ideal", "medio", "experto" }
for i = 1, 40 do
	local ficha = fijas[(i - 1) // 4 + 1] or fichaAlAzar()
	local pista, piloto = nombres[(i - 1) % 4 + 1], pilotos[(i - 1) // 4 % 3 + 1]
	local r = Simulador.simular(Ficha.aCoche(ficha), Pistas[pista], (Pilotos :: any)[piloto])
	caso("simular", { ficha = ficha, pista = pista, piloto = piloto }, {
		terminado = r.terminado,
		tiempo = r.tiempo,
		ruta = r.ruta,
		tempMaxima = r.tempMaxima,
		sectores = r.sectores,
	})
end

local categorias = {}
for _, c in Categorias do
	-- JSON no tiene infinito: sin `limite` significa libre
	table.insert(categorias, {
		id = c.id,
		gradoMax = c.gradoMax,
		limite = if c.limite < math.huge then c.limite else nil,
	})
end

fs.writeFile(
	"export/modelo.json",
	serde.encode("json", {
		nota = "Generado por pruebas/exportar.luau a partir de src/shared. No editar a mano.",
		version = Piezas.version,
		modelo = Modelo,
		campos = Piezas.campos,
		huecos = Piezas.huecos,
		aleronInicial = Piezas.aleronInicial,
		terrenos = Terrenos,
		pistas = Pistas,
		pilotos = Pilotos,
		categorias = categorias,
		casos = casos,
	})
)
print(`export/modelo.json: {#casos} casos`)
