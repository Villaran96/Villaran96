--!strict
-- Pistas como datos. Longitudes en metros (múltiplos de 10), pendiente en tanto por uno, radio en
-- metros y surco en cm. En un sector con varias rutas, la marcada `facil` la puede pasar cualquier
-- coche. lenta, mixta y rapida son virtuales: solo sirven para equilibrar.

local Tipos = require("../Tipos")

local function r(largo: number, pendiente: number, terreno: string, radio: number?, surco: number?): Tipos.Recta
	return { largo = largo, pendiente = pendiente, terreno = terreno, radio = radio, surco = surco }
end

-- Repite un bloque de trazado.
local function veces(n: number, bloque: { Tipos.Recta }): { Tipos.Recta }
	local t = {}
	for _ = 1, n do
		for _, x in bloque do
			table.insert(t, x)
		end
	end
	return t
end

local Pistas: { [string]: Tipos.Pista } = {
	montana = {
		id = "montana",
		nombre = "La montaña",
		version = 1,
		sectores = {
			{
				id = "escalon",
				nombre = "El Escalón",
				rutas = {
					{
						id = "rodeo",
						facil = true,
						trazado = {
							r(50, 0.05, "tierra"),
							r(20, 0.05, "tierra", 8),
							r(60, 0.20, "tierra"),
							r(20, 0.10, "tierra", 9),
							r(60, 0.20, "tierra"),
							r(20, 0.10, "tierra", 8),
							r(60, 0.20, "tierra"),
							r(20, 0.10, "tierra", 9),
							r(50, 0.20, "tierra"),
						},
					},
					{
						id = "rampa",
						trazado = {
							r(50, 0.05, "tierra"),
							r(20, 0.05, "tierra", 8),
							r(70, 0.40, "tierra"),
							r(20, 0.10, "tierra", 9),
							r(50, 0.20, "tierra"),
							r(20, 0.10, "tierra", 8),
							r(50, 0.20, "tierra"),
						},
					},
				},
			},
			{
				id = "barrizal",
				nombre = "El Barrizal",
				rutas = {
					{ id = "carril", facil = true, trazado = { r(100, 0.08, "grava", 60), r(150, 0.08, "grava"), r(100, 0.08, "grava", 45) } },
					{ id = "surcos", trazado = { r(90, 0.09, "barro", 70, 20), r(130, 0.09, "barro", nil, 24), r(80, 0.09, "barro", 45, 20) } },
					-- más corto y empinado: compensa con tacos o autoblocante, no con el coche de serie
					{
						id = "atajo",
						trazado = {
							r(40, 0.08, "barro", nil, 20),
							r(20, 0.05, "barro", 10, 20),
							r(80, 0.28, "barro", nil, 20),
							r(10, 0.02, "barro", 30, 20),
						},
					},
				},
			},
			{
				id = "cresta",
				nombre = "La Cresta",
				rutas = {
					{
						id = "cresta",
						facil = true,
						trazado = {
							r(160, -0.04, "roca"),
							r(110, 0.02, "roca", 120),
							r(80, 0.04, "roca"),
							r(100, 0.02, "roca", 90),
							r(70, 0.04, "roca"),
							r(120, 0.02, "roca", 140),
							r(40, 0.0, "roca"),
							r(20, 0.0, "roca", 20),
						},
					},
				},
			},
		},
	},
	lenta = {
		id = "lenta",
		nombre = "Lenta: horquillas y rampas",
		version = 1,
		sectores = {
			{
				id = "subida",
				nombre = "Subida",
				rutas = {
					{ id = "rodeo", facil = true, trazado = veces(6, { r(20, 0.08, "tierra", 6), r(100, 0.21, "tierra") }) },
					{ id = "rampa", trazado = veces(6, { r(20, 0.08, "tierra", 6), r(70, 0.34, "tierra") }) },
				},
			},
			{
				id = "cima",
				nombre = "Cima",
				rutas = { { id = "cima", facil = true, trazado = veces(8, { r(20, 0.06, "tierra", 7), r(60, 0.24, "tierra") }) } },
			},
		},
	},
	mixta = {
		id = "mixta",
		nombre = "Mixta: barro y curvas",
		version = 1,
		sectores = {
			{
				id = "barro",
				nombre = "Barro",
				rutas = {
					{ id = "grava", facil = true, trazado = veces(4, { r(40, 0.10, "grava", 25), r(150, 0.12, "grava") }) },
					{ id = "surcos", trazado = veces(4, { r(40, 0.08, "barro", 25, 24), r(80, 0.19, "barro", nil, 25) }) },
				},
			},
			{
				id = "enlace",
				nombre = "Enlace",
				rutas = { { id = "enlace", facil = true, trazado = veces(3, { r(100, 0.05, "barro", nil, 25), r(140, 0.08, "tierra"), r(30, 0.02, "tierra", 22) }) } },
			},
		},
	},
	rapida = {
		id = "rapida",
		nombre = "Rápida: cresta de roca",
		version = 1,
		sectores = {
			{
				id = "cresta",
				nombre = "Cresta",
				rutas = {
					{
						id = "cresta",
						facil = true,
						trazado = veces(4, {
							r(300, 0.06, "roca"),
							r(100, 0.0, "roca", 160),
							r(350, 0.03, "roca"),
							r(80, 0.0, "roca", 90),
						}),
					},
				},
			},
		},
	},
}

return Pistas
