--!strict
-- Pruebas del modelo. Desde roblox/: lune run pruebas/probar.luau

local process = require("@lune/process")

local Aero = require("../src/shared/Aero")
local CajaNegra = require("../src/shared/CajaNegra")
local Categoria = require("../src/shared/Categoria")
local comun = require("./comun")
local Dinamica = require("../src/shared/Dinamica")
local Ficha = require("../src/shared/Ficha")
local Modelo = require("../src/shared/config/Modelo")
local Montaje = require("../src/shared/Montaje")
local Motor = require("../src/shared/Motor")
local Piezas = require("../src/shared/config/Piezas")
local Pilotos = require("../src/shared/config/Pilotos")
local Pistas = require("../src/shared/config/Pistas")
local Simulador = require("../src/shared/Simulador")
local Terrenos = require("../src/shared/config/Terrenos")
local Tipos = require("../src/shared/Tipos")
local Trazado = require("../src/shared/Trazado")

local comprobar, cerca = comun.comprobar, comun.cerca
local FRIO = Modelo.tempSalida

-- Ficha con lo que haya en `cambios`, para probar datos que llegan mal.
local function rota(cambio: (any) -> ()): any
	local f: any = Ficha.nueva()
	cambio(f)
	return f
end

print("Casos de la tabla de diseno.md (±2 %)")
do
	local casos = {
		{ nombre = "Serie", ficha = comun.serie(), par2000 = 162, par = 180, rpm = 3800, cv = 117, cvt = 102 },
		{ nombre = "Trepador", ficha = comun.trepador(), par2000 = 209, par = 211, rpm = 2500, cv = 108, cvt = 94 },
		{ nombre = "Revolucionado", ficha = comun.revolucionado(), par2000 = 114, par = 176, rpm = 4900, cv = 146, cvt = 128 },
	}
	for _, c in casos do
		local coche = Ficha.aCoche(c.ficha)
		local par, rpm = Motor.parMaximo(coche)
		cerca(`{c.nombre}: par a 2.000 rpm`, Motor.par(coche, 2000, FRIO, 0, false), c.par2000, 0.02)
		cerca(`{c.nombre}: par máximo`, par, c.par, 0.02)
		cerca(`{c.nombre}: rpm del par máximo`, rpm, c.rpm, 0.02)
		cerca(`{c.nombre}: potencia`, (Motor.potenciaMaxima(coche)), c.cv, 0.02)
		cerca(`{c.nombre}: CV/t`, Categoria.cvPorTonelada(coche), c.cvt, 0.02)
	end
	comprobar("Serie entra en C", Categoria.deFicha(comun.serie()) == "C")
	comprobar("Revolucionado no entra en C", Categoria.coche(comun.revolucionado(), "C") == nil)
end

print("\nAerodinámica a 33 m/s")
do
	local casos = {
		{ nombre = "Serie a 4°", ficha = comun.serie(), del = -0.03, tras = -0.08, balance = 1.06 },
		{ nombre = "Alerón alto a 16°", ficha = Ficha.nueva({ aleron = "alto" }, 16), del = -0.05, tras = 0.12, balance = 0.85 },
		{
			nombre = "Alto a 12°, splitter y bajos",
			ficha = Ficha.nueva({ aleron = "alto", splitter = "largo", bajos = "planos" }, 12),
			del = 0.12,
			tras = 0.11,
			balance = 1.01,
		},
	}
	for _, c in casos do
		local a = Aero.fuerzas(Ficha.aCoche(c.ficha), 33)
		local bien = math.abs(a.repartoDel - 1 - c.del) <= 0.01 and math.abs(a.repartoTras - 1 - c.tras) <= 0.01
		comprobar(
			`{c.nombre}: ejes`,
			bien and math.abs(a.balance - c.balance) <= 0.015,
			string.format("%+.1f %% / %+.1f %%, balance %.2f", (a.repartoDel - 1) * 100, (a.repartoTras - 1) * 100, a.balance)
		)
	end
	local iguales = true
	for _, v in { 0, 5, 20, 33, 44.4 } do
		local coche = Ficha.aCoche(Ficha.nueva({ aleron = "alto", bajos = "planos" }, 14))
		local tramo: Tipos.Tramo = { pendiente = 0, terreno = Terrenos.roca, radio = 0, surco = 0, sector = 1 }
		local tunel = Aero.fuerzas(coche, v)
		local carrera = Dinamica.fuerzas(coche, Dinamica.estadoInicial(v), tramo).aero
		iguales = iguales
			and tunel.delantera == carrera.delantera
			and tunel.trasera == carrera.trasera
			and tunel.resistencia == carrera.resistencia
			and tunel.balance == carrera.balance
	end
	comprobar("Túnel y carrera dan cifras idénticas", iguales)
	local function carga(grados: number, capo: string): (number, boolean)
		local a = Aero.fuerzas(Ficha.aCoche(Ficha.nueva({ aleron = "alto", capo = capo }, grados)), 33)
		return a.trasera, a.enPerdida
	end
	local _, a16 = carga(16, "serie")
	local _, a18 = carga(18, "serie")
	local _, b16 = carga(16, "salidas")
	comprobar("El alerón entra en pérdida a partir de 16°, y antes con salidas", not a16 and a18 and b16)
	comprobar("En pérdida hay menos carga", carga(20, "serie") < carga(16, "serie"))
end

print("\nEl Escalón: rampa del 40 %")
do
	local coche, averiado = Ficha.aCoche(comun.serie()), Ficha.aCoche(Ficha.nueva({ bujias = "rota" }))
	local rampa: Tipos.Tramo = { pendiente = 0.4, terreno = Terrenos.tierra, radio = 0, surco = 0, sector = 1 }
	local parada = Dinamica.estadoInicial()
	local f, r = Dinamica.fuerzas(coche, parada, rampa), Dinamica.fuerzas(averiado, parada, rampa)
	local maximoRoto = 0
	for v = 0, 20 do
		maximoRoto = math.max(maximoRoto, Dinamica.fuerzas(averiado, Dinamica.estadoInicial(v), rampa).motor)
	end
	comprobar(
		"Fuerzas",
		f.motor > f.resistencia and maximoRoto < r.resistencia and f.traccion > f.motor,
		string.format("necesita %.0f N; sano %.0f; con bujía rota %.0f; agarre %.0f", f.resistencia, f.motor, maximoRoto, f.traccion)
	)
	local porRuta = {}
	for _, recorrido in Trazado.recorridos({ id = "x", nombre = "", version = 1, sectores = { Pistas.montana.sectores[1] } }) do
		porRuta[recorrido.id] = recorrido
	end
	comprobar("Sano sube la rampa", Simulador.recorrer(coche, porRuta.rampa).terminado)
	comprobar("Sano la sube con un piloto medio", Simulador.recorrer(coche, porRuta.rampa, Pilotos.medio).terminado)
	comprobar("Con bujía rota no la sube, ni bien conducido", not Simulador.recorrer(averiado, porRuta.rampa).terminado)
	comprobar("Con bujía rota sí pasa por el rodeo", Simulador.recorrer(averiado, porRuta.rodeo).terminado)
	local desdeParado = Dinamica.estadoInicial()
	for _ = 1, 100 do
		desdeParado = Dinamica.paso(coche, desdeParado, rampa, { gas = 1, freno = 0, ayuda = 0.9 }, 0.05)
	end
	comprobar("Sano arranca parado en plena rampa", desdeParado.v > 2, string.format("%.1f m/s en 5 s", desdeParado.v))
end

print("\nEl Barrizal: el atajo pide tacos o autoblocante")
do
	local barrizal = { id = "x", nombre = "", version = 1, sectores = { Pistas.montana.sectores[2] } }
	local entrada: Tipos.Estado = { v = 12, temp = 90, marcha = 2, pausa = 0, protegido = false }
	local function mejorRuta(ficha: Tipos.Ficha): string
		local ruta, tiempo = "", math.huge
		for _, recorrido in Trazado.recorridos(barrizal) do
			local t = Simulador.recorrer(Ficha.aCoche(ficha), recorrido, nil, entrada).tiempo
			if t < tiempo then
				ruta, tiempo = recorrido.id, t
			end
		end
		return ruta
	end
	comprobar("A Serie le conviene otra ruta", mejorRuta(comun.serie()) ~= "atajo")
	comprobar("Con tacos, el atajo", mejorRuta(Ficha.nueva({ neumaticos = "tacos" })) == "atajo")
	comprobar("Con autoblocante, el atajo", mejorRuta(Ficha.nueva({ diferencial = "autoblocante" })) == "atajo")
end

print("\nTemperatura")
do
	local maxima = 0
	for _, pista in comun.pistas do
		maxima = math.max(maxima, Simulador.simular(Ficha.aCoche(comun.serie()), pista).tempMaxima)
	end
	comprobar("Serie llega a 98–106 °C en la pista más dura", maxima >= 98 and maxima <= 106.5, string.format("%.1f", maxima))
	local caliente = Ficha.aCoche(Ficha.con(comun.revolucionado(), "radiador", "compacto"))
	local t = Simulador.simular(caliente, Pistas.lenta).tempMaxima
	comprobar("Revolucionado con radiador compacto pasa de 115 °C", t > 115, string.format("%.1f", t))
	local tramo: Tipos.Tramo = { pendiente = 0, terreno = Terrenos.roca, radio = 0, surco = 0, sector = 1 }
	local e: Tipos.Estado = { v = 10, temp = 116, marcha = 1, pausa = 0, protegido = false }
	e = Dinamica.paso(caliente, e, tramo, { gas = 0, freno = 0 }, 0.1)
	local entra = e.protegido
	while e.temp > 106 do
		e = Dinamica.paso(caliente, e, tramo, { gas = 0, freno = 0 }, 0.1)
	end
	local sigue = e.protegido
	while e.temp > 104.9 do
		e = Dinamica.paso(caliente, e, tramo, { gas = 0, freno = 0 }, 0.1)
	end
	comprobar("La protección entra a 115 y sale a 105", entra and sigue and not e.protegido)
end

print("\nNadie queda atascado en la ruta fácil")
do
	-- Cota pesimista: el peor motor a 2.000 rpm, el mayor peso de motor y todos los chasis posibles.
	local APARTE = { volante = true, radiador = true, capo = true } -- no cambian el empuje parado, solo pesan
	local MOTOR = { ciguenal = true, pistones = true, culata = true, levas = true, admision = true, bujias = true, escape = true, filtro = true }
	local function combinar(filtro: (string) -> boolean, visitar: (Tipos.Coche, { [string]: string }) -> ())
		local huecos: { Tipos.Hueco } = {}
		for _, h in Piezas.huecos do
			if filtro(h.id) then
				table.insert(huecos, h)
			end
		end
		local cambios: { [string]: string } = {}
		local function seguir(i: number)
			if i > #huecos then
				visitar(Ficha.aCoche(Ficha.nueva(cambios, 0)), cambios)
				return
			end
			for _, pieza in huecos[i].piezas do
				if not pieza.oculta then
					cambios[huecos[i].id] = pieza.id
					seguir(i + 1)
				end
			end
		end
		seguir(1)
	end
	local peorPar: { [string]: number } = {}
	local peorMotor: { [string]: string } = {}
	combinar(function(id)
		return MOTOR[id] == true
	end, function(coche, cambios)
		for id, terreno in Terrenos do
			local par = Motor.par(coche, Modelo.rpmEmbrague, 95, terreno.polvo, false)
			if par < (peorPar[id] or math.huge) then
				peorPar[id] = par
				if id == "barro" then
					peorMotor = table.clone(cambios)
				end
			end
		end
	end)
	-- lo que más pueden pesar las piezas que no se combinan con el chasis
	local kgMotor = 0
	for _, hueco in Piezas.huecos do
		if MOTOR[hueco.id] or APARTE[hueco.id] then
			local mayor = 0
			for _, pieza in hueco.piezas do
				local kg = pieza.datos.kg
				if kg then
					mayor = math.max(mayor, kg.valor)
				end
			end
			kgMotor += mayor
		end
	end
	local tramos: { [string]: Tipos.Tramo } = {}
	for _, pista in Pistas do
		for _, tramo in Trazado.recorridos(pista)[1].tramos do
			tramos[`{tramo.terreno.id} {tramo.pendiente} {tramo.surco}`] = tramo
		end
	end
	local margen, donde = math.huge, ""
	local peorChasis: { [string]: string } = {}
	combinar(function(id)
		return not MOTOR[id] and not APARTE[id]
	end, function(coche, cambios)
		coche.masa += kgMotor
		local relacion = Modelo.marchas[1] * coche.final / Modelo.radioRueda * Modelo.rendimiento
		for id, tramo in tramos do
			local f = Dinamica.fuerzas(coche, Dinamica.estadoInicial(), tramo, Pilotos.medio.traccion)
			-- cuesta abajo no hay nada que vencer
			local m = if f.resistencia > 0 then math.min(peorPar[tramo.terreno.id] * relacion, f.traccion) / f.resistencia else math.huge
			if m < margen then
				margen, donde, peorChasis = m, id, table.clone(cambios)
			end
		end
	end)
	comprobar("El peor montaje arranca desde parado en cualquier tramo", margen > 1, string.format("margen ×%.2f en %s", margen, donde))
	local peor = table.clone(peorMotor)
	for hueco, id in peorChasis do
		peor[hueco] = id
	end
	for _, extra in { { volante = "pesado", radiador = "compacto", capo = "liso" }, { volante = "pesado", radiador = "grande", capo = "serie" } } do
		for h, id in extra do
			peor[h] = id
		end
		for _, pista in { Pistas.lenta, Pistas.mixta, Pistas.rapida, Pistas.montana } do
			local r = Simulador.recorrer(Ficha.aCoche(Ficha.nueva(peor, 0)), Trazado.recorridos(pista)[1], Pilotos.medio)
			comprobar(`El peor montaje termina {pista.nombre}`, r.terminado, string.format("%.0f s, %.0f °C", r.tiempo, r.tempMaxima))
		end
	end
	local ardiendo = Dinamica.estadoInicial()
	ardiendo.temp, ardiendo.protegido = 114, true
	local r = Simulador.recorrer(Ficha.aCoche(Ficha.nueva(peor, 0)), Trazado.recorridos(Pistas.lenta)[1], Pilotos.medio, ardiendo)
	comprobar("También si arranca recalentado: espera, se enfría y sigue", r.terminado, string.format("%.0f s", r.tiempo))
end

print("\nGrados y categorías")
do
	local cambios = { neumaticos = "tacos", suspension = "alta", diferencial = "autoblocante", bujias = "frias" }
	local g1, g3 = Ficha.nueva(cambios, 4, 1), Ficha.nueva(cambios, 4, 3)
	local c1, c3 = Categoria.coche(g1, "C"), Categoria.coche(g3, "C")
	assert(c1 and c3)
	local iguales, mejora = true, 0
	for _, pista in comun.pistas do
		iguales = iguales and Simulador.simular(c1, pista).tiempo == Simulador.simular(c3, pista).tiempo
		mejora += Simulador.simular(Ficha.aCoche(g1), pista).tiempo - Simulador.simular(Ficha.aCoche(g3), pista).tiempo
	end
	comprobar("En C, grado 1 y grado 3 dan el mismo tiempo", iguales)
	comprobar("Sin tope, el grado 3 es más rápido", mejora > 0, string.format("%.2f s en tres pistas", mejora))
	local todo = true
	for _, v in comun.variantes() do
		local uno, tres = 0, 0
		for _, pista in comun.pistas do
			uno += Simulador.simular(Ficha.aCoche(Ficha.nueva({ [v.hueco] = v.pieza }, nil, 1)), pista).tiempo
			tres += Simulador.simular(Ficha.aCoche(Ficha.nueva({ [v.hueco] = v.pieza }, nil, 3)), pista).tiempo
		end
		if tres >= uno then
			todo = false
			print(`      {v.hueco} {v.pieza}: grado 3 no mejora`)
		end
	end
	comprobar("Subir de grado mejora la suma de las tres pistas en las 36 variantes", todo)
end

print("\nDatos que llegan mal")
do
	comprobar("Ficha correcta", Ficha.validar(Ficha.nueva({ aleron = "alto" }, 20, 3)) ~= nil)
	local malos: { [string]: any } = {
		["número"] = 5,
		["versión"] = rota(function(f)
			f.version = 99
		end),
		["ángulo NaN"] = rota(function(f)
			f.aleron = 0 / 0
		end),
		["ángulo infinito"] = rota(function(f)
			f.aleron = math.huge
		end),
		["ángulo negativo"] = rota(function(f)
			f.aleron = -1
		end),
		["13° en el alerón bajo"] = rota(function(f)
			f.aleron = 13
		end),
		["hueco inventado"] = rota(function(f)
			f.piezas.turbo = { pieza = "serie", grado = 1 }
		end),
		["pieza inventada"] = rota(function(f)
			f.piezas.levas.pieza = "magica"
		end),
		["falta un hueco"] = rota(function(f)
			f.piezas.levas = nil
		end),
		["grado 4"] = rota(function(f)
			f.piezas.levas.grado = 4
		end),
		["grado 1,5"] = rota(function(f)
			f.piezas.levas.grado = 1.5
		end),
		["grado NaN"] = rota(function(f)
			f.piezas.levas.grado = 0 / 0
		end),
	}
	comprobar("Se rechaza: nil", (Ficha.validar(nil)) == nil)
	for nombre, dato in malos do
		comprobar(`Se rechaza: {nombre}`, (Ficha.validar(dato)) == nil)
	end
end

print("\nPaso de simulación")
do
	local coche = Ficha.aCoche(comun.serie())
	comprobar("Sin par por encima del corte ni parado", Motor.par(coche, Motor.rpmCorte(coche), FRIO, 0, false) == 0 and Motor.par(coche, 0, FRIO, 0, false) == 0)
	local tramo: Tipos.Tramo = { pendiente = 0, terreno = Terrenos.tierra, radio = 0, surco = 0, sector = 1 }
	local e = Dinamica.estadoInicial(20)
	local minima = 1
	for _ = 1, 200 do
		e = Dinamica.paso(coche, e, tramo, { gas = 0, freno = 1 }, 0.05)
		minima = math.min(minima, e.v)
	end
	comprobar("Frenar detiene el coche sin ir marcha atrás", e.v == 0 and minima == 0)
	local barro: Tipos.Tramo = { pendiente = 0.15, terreno = Terrenos.barro, radio = 0, surco = 0, sector = 1 }
	local blandos = Ficha.aCoche(Ficha.nueva({ neumaticos = "blandos", final = "corto" }))
	local con, sin = Dinamica.estadoInicial(4), Dinamica.estadoInicial(4)
	for _ = 1, 20 do
		con = Dinamica.paso(blandos, con, barro, { gas = 1, freno = 0, ayuda = 0.9 }, 0.05)
		sin = Dinamica.paso(blandos, sin, barro, { gas = 1, freno = 0 }, 0.05)
	end
	comprobar("En barro, patinar es peor que dosificar", sin.v < con.v, string.format("%.2f frente a %.2f m/s", sin.v, con.v))
	local dt, peor = Modelo.dt, 0
	local normal = {}
	for i, pista in comun.pistas do
		normal[i] = Simulador.simular(coche, pista).tiempo
	end
	Modelo.dt = 0.02
	for i, pista in comun.pistas do
		peor = math.max(peor, math.abs(Simulador.simular(coche, pista).tiempo / normal[i] - 1))
	end
	Modelo.dt = dt
	comprobar("El tiempo no depende del paso (0,1 o 0,02 s)", peor < 0.005, string.format("%.2f %%", peor * 100))
end

print("\nCaja negra")
do
	local disponibles = Montaje.catalogo(1)
	local aciertos, casos, inicio, analisis = 0, 0, os.clock(), 0
	math.randomseed(7)
	for caso = 1, 24 do
		local cambios = {}
		for _, h in Piezas.huecos do
			if math.random() < 0.4 then
				cambios[h.id] = h.piezas[math.random(1, 3)].id
			end
		end
		local ficha = Ficha.nueva(cambios, 0)
		local pista = ({ Pistas.lenta, Pistas.mixta, Pistas.rapida, Pistas.montana })[caso % 4 + 1]
		local d = math.random()
		local function entre(a: number, b: number): number
			return a + (b - a) * math.clamp(d + (math.random() - 0.5) * 0.4, 0, 1)
		end
		local m, x = Pilotos.medio, Pilotos.experto
		local piloto =
			{ curva = entre(m.curva, x.curva), freno = entre(m.freno, x.freno), traccion = 0.9, gas = entre(m.gas, x.gas) }
		local antes = Simulador.simular(Ficha.aCoche(ficha), pista, piloto)
		for _, recorrido in Trazado.recorridos(pista) do
			if recorrido.id == antes.ruta then
				local reloj = os.clock()
				local informe = CajaNegra.analizar(ficha, recorrido, antes.tiempos, disponibles)
				analisis += os.clock() - reloj
				local consejo = informe.consejos[1]
				if consejo and consejo.gana > 0 then
					casos += 1
					local nuevo = Ficha.aCoche(Montaje.aplicar(ficha, consejo.cambio))
					if Simulador.recorrer(nuevo, recorrido, piloto).tiempo < antes.tiempo then
						aciertos += 1
					end
				end
			end
		end
	end
	comprobar("El consejo mejora de verdad al menos el 80 % de las veces", aciertos >= 0.8 * casos, `{aciertos} de {casos}`)
	print(string.format("      cada análisis tarda %.2f s aquí", analisis / 24))

	local recorrido = Trazado.recorridos(Pistas.rapida)[1]
	local ideal = Simulador.recorrer(Ficha.aCoche(comun.serie()), recorrido)
	local informe = CajaNegra.analizar(comun.serie(), recorrido, ideal.tiempos, disponibles)
	comprobar("Conducción ideal: nada que achacar a las manos", math.abs(informe.manos) < 1e-6 and informe.coche > 0)
	local solo = CajaNegra.analizar(comun.serie(), recorrido, ideal.tiempos, {})
	comprobar("Sin piezas propias solo aconseja el ángulo", #solo.consejos > 0 and solo.consejos[1].cambio.hueco == "aleron")
	print(string.format("      reloj %.0f s", os.clock() - inicio))
end

if comun.resumen() > 0 then
	process.exit(1)
end
