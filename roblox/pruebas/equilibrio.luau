--!strict
-- Informe de equilibrio de las 36 variantes, sueltas y por parejas.
-- Desde roblox/: lune run pruebas/equilibrio.luau

local process = require("@lune/process")

local comun = require("./comun")
local Ficha = require("../src/shared/Ficha")
local Modelo = require("../src/shared/config/Modelo")
local Simulador = require("../src/shared/Simulador")
local Tipos = require("../src/shared/Tipos")

local comprobar = comun.comprobar
local pistas = table.clone(comun.pistas)
table.insert(pistas, comun.montana)
local VIRTUALES = #comun.pistas

local function tiempos(ficha: Tipos.Ficha): { number }
	local coche = Ficha.aCoche(ficha)
	local t = {}
	for i, pista in pistas do
		t[i] = Simulador.simular(coche, pista).tiempo
	end
	return t
end

local bases = {
	{ nombre = "Serie", ficha = comun.serie() },
	{ nombre = "Trepador", ficha = comun.trepador() },
	{ nombre = "Revolucionado", ficha = comun.revolucionado() },
}
local referencia: { { number } } = {}
print("Tiempos ideales en segundos: lenta, mixta, rápida, montaña")
for b, base in bases do
	referencia[b] = tiempos(base.ficha)
	print(string.format("  %-14s %7.2f %7.2f %7.2f %7.2f", base.nombre, table.unpack(referencia[b])))
end

print("\nDiferencia de cada variante frente a su base, en segundos (negativo = más rápido)")
print(string.format("%-26s|%-32s|%-32s|%s", "", " Serie", " Trepador", " Revolucionado"))
local variantes = comun.variantes()
local sueltas: { { number } } = {}
local sinVictoria, dominantes, flojas, ganaMenos = {}, {}, {}, math.huge
local dominaOtraBase: { string } = {}
for v, variante in variantes do
	local linea = string.format("%-12s%-14s", variante.hueco, variante.pieza)
	for b, base in bases do
		linea ..= "|"
		if base.ficha.piezas[variante.hueco].pieza == variante.pieza then
			linea ..= string.format(" %-31s", "(ya montada)")
			continue
		end
		local t = tiempos(Ficha.con(base.ficha, variante.hueco, variante.pieza))
		local d: { number } = {}
		local mejor = math.huge
		local peor = -math.huge
		for i = 1, #pistas do
			d[i] = t[i] - referencia[b][i]
			if i <= VIRTUALES then
				mejor = math.min(mejor, d[i])
				peor = math.max(peor, d[i])
			end
		end
		linea ..= string.format(" %+6.2f %+6.2f %+6.2f %+6.2f    ", d[1], d[2], d[3], d[4])
		local nombre = `{variante.hueco} {variante.pieza}`
		if b == 1 then
			sueltas[v] = d
			ganaMenos = math.min(ganaMenos, -mejor)
			if mejor >= 0 then
				table.insert(sinVictoria, nombre)
			end
			if peor < 0 then
				table.insert(dominantes, nombre)
			end
			if math.max(-mejor, peor) < variante.minimo then
				table.insert(flojas, nombre)
			end
		elseif peor < 0 then
			table.insert(dominaOtraBase, `{nombre} en {base.nombre}`)
		end
	end
	print(linea)
end

print("\nParejas sobre Serie")
local parejas = 0
local ganadoras: { { peor: number, texto: string, d: { number } } } = {}
local sinergia: { { extra: number, texto: string } } = {}
for a = 1, #variantes do
	for b = a + 1, #variantes do
		local x, y = variantes[a], variantes[b]
		if x.hueco == y.hueco then
			continue
		end
		parejas += 1
		local coche = Ficha.aCoche(Ficha.nueva({ [x.hueco] = x.pieza, [y.hueco] = y.pieza }))
		local peor = -math.huge
		local d: { number } = {}
		for i, pista in comun.pistas do
			d[i] = Simulador.simular(coche, pista).tiempo - referencia[1][i]
			peor = math.max(peor, d[i])
			local extra = d[i] - sueltas[a][i] - sueltas[b][i]
			table.insert(sinergia, { extra = extra, texto = `{x.hueco} {x.pieza} + {y.hueco} {y.pieza} en {pista.id}` })
		end
		if peor < 0 then
			table.insert(ganadoras, { peor = peor, texto = `{x.hueco} {x.pieza} + {y.hueco} {y.pieza}`, d = d })
		end
	end
end
table.sort(ganadoras, function(p: { peor: number }, q: { peor: number })
	return p.peor < q.peor
end)
table.sort(sinergia, function(p: { extra: number }, q: { extra: number })
	return p.extra < q.extra
end)
print(`  {#ganadoras} de {parejas} parejas mejoran las tres pistas. Las más fuertes:`)
for i = 1, math.min(8, #ganadoras) do
	local g = ganadoras[i]
	print(string.format("    %-46s %+.2f %+.2f %+.2f", g.texto, g.d[1], g.d[2], g.d[3]))
end
print("  Se potencian (segundos de más sobre la suma):")
for i = 1, 5 do
	print(string.format("    %+.2f %s", sinergia[i].extra, sinergia[i].texto))
end
print("  Se estorban:")
for i = 0, 4 do
	local s = sinergia[#sinergia - i]
	print(string.format("    %+.2f %s", s.extra, s.texto))
end

print("\nAceptación")
local function lista(t: { string }): string
	return if #t == 0 then "sin excepciones" else `fallan {table.concat(t, ", ")}`
end
comprobar("Cada variante mejora alguna pista", #sinVictoria == 0, lista(sinVictoria))
comprobar("Ninguna mejora las tres", #dominantes == 0, lista(dominantes))
comprobar("Todas mueven el tiempo mínimo del diseño", #flojas == 0, lista(flojas))
-- Con victorias de décimas, el paso de tiempo podría decidir el signo: se repite a la mitad.
do
	local dt = Modelo.dt
	Modelo.dt = dt / 2
	local cambian = {}
	local base = tiempos(comun.serie())
	for _, variante in variantes do
		local t = tiempos(Ficha.con(comun.serie(), variante.hueco, variante.pieza))
		local mejor, peor = math.huge, -math.huge
		for i = 1, VIRTUALES do
			mejor = math.min(mejor, t[i] - base[i])
			peor = math.max(peor, t[i] - base[i])
		end
		if mejor >= 0 or peor <= 0 then
			table.insert(cambian, `{variante.hueco} {variante.pieza}`)
		end
	end
	Modelo.dt = dt
	comprobar("Lo anterior se mantiene con la mitad de paso", #cambian == 0, lista(cambian))
end
do
	local angulos, pierde = {}, 0
	for i, pista in comun.pistas do
		local mejor, peor = math.huge, -math.huge
		for a = 0, 12, 2 do
			local t = Simulador.simular(Ficha.aCoche(Ficha.nueva(nil, a)), pista).tiempo
			if t < mejor then
				mejor, angulos[i] = t, a
			end
			peor = math.max(peor, t)
		end
		pierde = math.max(pierde, peor - mejor)
	end
	comprobar(
		"El ángulo ideal del alerón de serie cambia al menos 4° entre pistas",
		math.max(table.unpack(angulos)) - math.min(table.unpack(angulos)) >= 4,
		string.format("%d°, %d°, %d°; elegir mal cuesta hasta %.2f s", angulos[1], angulos[2], angulos[3], pierde)
	)
end
comprobar("Trepador gana a Serie en la lenta y pierde en la rápida", referencia[2][1] < referencia[1][1] and referencia[2][3] > referencia[1][3])
comprobar("Revolucionado gana en la rápida y pierde en la lenta", referencia[3][3] < referencia[1][3] and referencia[3][1] > referencia[1][1])
local limite = -0.5
comprobar(
	"Ninguna pareja mejora las tres pistas en más de 0,5 s cada una",
	#ganadoras == 0 or ganadoras[1].peor > limite,
	if ganadoras[1] then string.format("la peor, %.2f s", ganadoras[1].peor) else nil
)
print(string.format("  La victoria más pequeña de una variante es de %.2f s", ganaMenos))
print(`  Mejoran las tres pistas sobre otra base (información): {table.concat(dominaOtraBase, ", ")}`)
print(string.format("  Reloj: %.0f s", os.clock()))
if comun.resumen() > 0 then
	process.exit(1)
end
