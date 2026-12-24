--!strict
-- Categoría por CV/t. Cada categoría recorta los grados a su tope antes de medir y de correr.

local Categorias = require("./config/Categorias")
local Ficha = require("./Ficha")
local Motor = require("./Motor")
local Tipos = require("./Tipos")

local Categoria = {}

function Categoria.cvPorTonelada(coche: Tipos.Coche): number
	return Motor.potenciaMaxima(coche) / (coche.masa / 1000)
end

-- Coche tal como corre en esa categoría, o nil si no cabe en ella.
function Categoria.coche(ficha: Tipos.Ficha, id: string): Tipos.Coche?
	for _, categoria in Categorias do
		if categoria.id == id then
			local coche = Ficha.aCoche(ficha, categoria.gradoMax)
			return if Categoria.cvPorTonelada(coche) <= categoria.limite then coche else nil
		end
	end
	return nil
end

-- La más baja en la que cabe.
function Categoria.deFicha(ficha: Tipos.Ficha): string
	for _, categoria in Categorias do
		if Categoria.coche(ficha, categoria.id) then
			return categoria.id
		end
	end
	return "S"
end

return Categoria
