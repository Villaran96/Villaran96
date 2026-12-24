--!strict
-- Ficha del coche: hueco → pieza y grado, más el ángulo del alerón. Se guarda y se envía tal cual;
-- `aCoche` la convierte en los números que lee la física.

local Modelo = require("./config/Modelo")
local Piezas = require("./config/Piezas")
local Tipos = require("./Tipos")

local Ficha = {}

local porHueco: { [string]: { [string]: Tipos.Pieza } } = {}
for _, hueco in Piezas.huecos do
	local mapa = {}
	for _, pieza in hueco.piezas do
		mapa[pieza.id] = pieza
	end
	porHueco[hueco.id] = mapa
end

function Ficha.pieza(hueco: string, id: string): Tipos.Pieza?
	local mapa = porHueco[hueco]
	return if mapa then mapa[id] else nil
end

-- Ficha de serie con los cambios indicados: `nueva({ levas = "par" }, 8, 2)`.
function Ficha.nueva(cambios: { [string]: string }?, aleron: number?, grado: number?): Tipos.Ficha
	local piezas = {}
	for _, hueco in Piezas.huecos do
		local id = if cambios and cambios[hueco.id] then cambios[hueco.id] else "serie"
		assert(porHueco[hueco.id][id], `No existe {hueco.id}/{id}`)
		piezas[hueco.id] = { pieza = id, grado = grado or 1 }
	end
	return { version = Piezas.version, piezas = piezas, aleron = aleron or Piezas.aleronInicial }
end

-- Copia con una pieza distinta.
function Ficha.con(ficha: Tipos.Ficha, hueco: string, id: string, grado: number?): Tipos.Ficha
	local piezas = table.clone(ficha.piezas)
	piezas[hueco] = { pieza = id, grado = grado or 1 }
	return { version = ficha.version, piezas = piezas, aleron = ficha.aleron }
end

function Ficha.conAleron(ficha: Tipos.Ficha, grados: number): Tipos.Ficha
	return { version = ficha.version, piezas = ficha.piezas, aleron = grados }
end

-- Revisa un dato que llega de fuera (cliente o guardado) y devuelve una ficha limpia, o nil y el
-- motivo. No comprueba la propiedad de las piezas: eso lo hace el servidor.
function Ficha.validar(dato: unknown): (Tipos.Ficha?, string?)
	if type(dato) ~= "table" then
		return nil, "la ficha no es una tabla"
	end
	local t = dato :: { [unknown]: unknown }
	if t.version ~= Piezas.version then
		return nil, "versión desconocida"
	end
	local aleron = t.aleron
	if type(aleron) ~= "number" or aleron ~= aleron or math.abs(aleron) == math.huge then
		return nil, "ángulo no válido"
	end
	local origen = t.piezas
	if type(origen) ~= "table" then
		return nil, "faltan las piezas"
	end
	local piezas = {}
	for hueco, montada in origen :: { [unknown]: unknown } do
		if type(hueco) ~= "string" or not porHueco[hueco] or type(montada) ~= "table" then
			return nil, "hueco desconocido"
		end
		local m = montada :: { [unknown]: unknown }
		local id, grado = m.pieza, m.grado
		if type(id) ~= "string" or not porHueco[hueco][id] then
			return nil, `pieza desconocida en {hueco}`
		end
		if type(grado) ~= "number" or not (grado >= 1 and grado <= Modelo.gradoMax) or grado % 1 ~= 0 then
			return nil, `grado no válido en {hueco}`
		end
		piezas[hueco] = { pieza = id, grado = grado }
	end
	for _, hueco in Piezas.huecos do
		if not piezas[hueco.id] then
			return nil, `falta {hueco.id}`
		end
	end
	local ficha = { version = Piezas.version, piezas = piezas, aleron = aleron }
	if aleron < 0 or aleron > Ficha.aCoche(ficha).aleronMax then
		return nil, "ángulo fuera de rango"
	end
	return ficha, nil
end

local function factorGrado(signo: Tipos.Signo, grado: number): number
	if signo == "+" then
		return 1 + Modelo.gradoBeneficio * (grado - 1)
	elseif signo == "-" then
		return 1 - Modelo.gradoContra * (grado - 1)
	end
	return 1
end

-- `gradoMaximo` es el tope de la categoría: una pieza superior rinde como el tope.
function Ficha.aCoche(ficha: Tipos.Ficha, gradoMaximo: number?): Tipos.Coche
	local tope = gradoMaximo or Modelo.gradoMax
	local c: { [string]: any } = {}
	local modos: { [string]: string } = {}
	for _, campo in Piezas.campos do
		c[campo.id] = campo.base
		modos[campo.id] = campo.modo
	end
	for _, hueco in Piezas.huecos do
		local montada = ficha.piezas[hueco.id]
		local pieza = porHueco[hueco.id][montada.pieza]
		local grado = math.min(montada.grado, tope)
		local hayBeneficio = pieza.neumatico ~= nil
		for id, d in pieza.datos do
			hayBeneficio = hayBeneficio or d.signo == "+"
			local k = factorGrado(d.signo, grado)
			if modos[id] == "producto" then
				c[id] *= 1 + (d.valor - 1) * k
			else
				c[id] += d.valor * k
			end
		end
		if not hayBeneficio and pieza.id ~= "serie" and not pieza.oculta then
			c.par *= 1 + Modelo.gradoPar * (grado - 1)
		end
		if pieza.neumatico then
			c.neumatico = pieza.neumatico
			c.neumaticoGrado = grado
		end
	end
	c.aleron = math.clamp(ficha.aleron, 0, c.aleronMax)
	c.masa = Modelo.masaBase + c.kg
	return c :: any
end

return Ficha
