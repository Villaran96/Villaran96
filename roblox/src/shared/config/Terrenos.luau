--!strict
-- Agarre por tipo de neumático. Añadir un terreno (nieve) es añadir una fila.

local Tipos = require("../Tipos")

local Terrenos: { [string]: Tipos.Terreno } = {
	tierra = {
		id = "tierra",
		nombre = "Tierra firme",
		agarre = { serie = 0.95, tacos = 0.93, blandos = 0.97 },
		rodadura = 0.03,
		polvo = 0.0,
		desequilibrio = 0.04,
		bache = 0.3,
	},
	grava = {
		id = "grava",
		nombre = "Grava",
		agarre = { serie = 0.80, tacos = 0.82, blandos = 0.74 },
		rodadura = 0.08,
		polvo = 0.3,
		desequilibrio = 0.06,
		bache = 0.4,
	},
	barro = {
		id = "barro",
		nombre = "Barro",
		agarre = { serie = 0.62, tacos = 0.67, blandos = 0.57 },
		rodadura = 0.12,
		polvo = 1.0,
		desequilibrio = 0.12,
		bache = 0.6,
	},
	roca = {
		id = "roca",
		nombre = "Roca",
		agarre = { serie = 1.00, tacos = 0.97, blandos = 1.03 },
		rodadura = 0.02,
		polvo = 0.0,
		desequilibrio = 0.03,
		bache = 0.2,
	},
}

return Terrenos
