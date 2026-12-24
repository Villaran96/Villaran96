# Diseño: coche pieza a pieza y montaña

Fecha: 2026-12-24. Nombre provisional: *Every Bolt Counts*. Nada se ha probado en Studio.
**[P]** = decisión de productor que el dueño aún no ha confirmado.

## Resumen

Subes una montaña, el coche se queda corto, cambias una pieza, la oyes o la ves actuar y
vuelves a subir. Todo el vehículo se personaliza, del cigüeñal al alerón.

| Plazo | Qué hace el jugador |
|---|---|
| 30 s | Dosifica el gas en una rampa resbaladiza. Debe gustar sin premio |
| 10 min | Corre, lee la caja negra, cambia una o dos piezas y mejora su tiempo |
| Cada día | Mira cómo está la montaña, adapta el coche y reta a un fantasma |

**Decidido por el dueño:** personalizar todo el vehículo, con túnel de viento; montaña y barro
primero, nieve y editor después; sin choques; conducción accesible en la que cada pieza se nota;
modelos en Blender; 150–200 € en total. No debe parecerse a *Build an engine*.

**[P]:** categorías por potencia con tope de grado, ninguna pieza de rendimiento exclusiva de
pago, marcas inventadas, montaje guiado y un solo coche en el prototipo.

**Steam, quizá después:** un juego de Roblox no se exporta; habría que rehacerlo en otro motor.
Por eso reglas y datos van en módulos puros, sin API de Roblox.

## Ideas propias

| Idea | Cómo funciona y qué aporta |
|---|---|
| **Caja negra** | Reparte el tiempo perdido entre «coche» y «manos». Corres contra *tu fantasma con la pieza aconsejada*: cada derrota es un plan |
| **Túnel jugable** | Mueves el humo con el dedo y equilibras el coche sobre dos básculas |
| **La montaña recuerda** | Las ruedas excavan surcos: la mejor trazada cambia |
| **Cordada** | Dos coches unidos por cable: crea el «ven a ayudarme» |

## Primeros 3 minutos

| Segundo | Qué pasa |
|---|---|
| 0–10 | Aparece sentado, motor en marcha. Solo se ilumina el acelerador |
| 10–35 | Llega a El Escalón. El motor petardea: una bujía está rota. No sube |
| 35–55 | Vuelve solo al taller y el motor se abre. Cambia la bujía: **primera recompensa** |
| 55–110 | Mantiene Arrancar, suena redondo y supera El Escalón |
| 110–150 | Ve la cumbre, su tiempo y tres fantasmas: **primera meta** |
| 150–180 | Primera caja negra. Elige gratis una de dos piezas opuestas |
| Minuto 5 | En La Cresta la trasera flota. Se abre el túnel de viento |

**El Escalón:** rampa firme del 40 %, 70 m, tras una horquilla de 8 m/s. Necesita 4.500 N. Con
la bujía rota (par × 0,70) hay 4.130 N como máximo; reparado, 5.300 N desde 2.000 rpm. El
agarre permite 8.800 N. Tras tres fallos ya reparado, se señala el rodeo.

## Modelo de piezas

Cada hueco tiene la pieza de serie y dos variantes opuestas. Se conservan para siempre, se
cambian gratis y **valen para los dos coches**; cada coche guarda su propio montaje.

**Grados 1 a 3** (lanzamiento): el catálogo marca cada dato como beneficio, contrapartida o
neutro. Sobre la diferencia con la serie, cada grado suma un 25 % al beneficio y quita un 20 %
a la contrapartida. Lo neutro no cambia; si no hay beneficio puro, da un 1 % de par.

**Mandan los módulos** de `src/shared/config` (`Piezas`, `Terrenos`, `Pistas`, `Modelo`). Estas
tablas son su copia legible, con los valores ya equilibrados por simulación.

### Prototipo: 18 huecos

**Motor (10), y transmisión y rodadura (4)**

| Hueco | Variante A | Variante B | Se nota en |
|---|---|---|---|
| Cigüeñal | Largo: cilindrada × 1,09; corte × 0,82; pico −100 | Corto: × 0,96; × 1,04; pico +300 | Empuje o estirada |
| Pistones | Alta compresión: 10,1; calor × 1,10 | Baja: 9,0; calor × 0,83 (serie 9,5) | Fuerza o aguante |
| Culata | Grande: flujo × 1,10; pico +150; caída +0,10 | Fina: × 0,88; caída −0,12 | Aire arriba o respuesta abajo |
| Levas | De par: pico −300; caída −0,10; par × 1,015 | De alta: +350; +0,20 | Trepa o «despierta» arriba |
| Volante motor | Ligero: inercia 0,09; −5 kg; patina × 1,4 | Pesado: 0,175; +7 kg; patina × 0,55 (serie 0,12) | Sube vivo o tracciona fino |
| Admisión | Larga: pico −150; par × 1,025; flujo × 0,96 | Corta: +150; × 1,04; caída +0,05 | Salida de curva o velocidad |
| Filtro | Directo: flujo × 1,08; pierde 12 % de par en barro; −3 kg | Elevado: × 0,96; pierde 4 %; +3 kg (serie pierde 8 %) | Potencia limpia o constante |
| Bujías | Frías: margen 0,41; par × 0,995, y × 0,97 bajo 2.500 rpm | Calientes: 0,15; × 1,04 (serie 0,20) | Aguanta calor o responde abajo |
| Escape | Libre: flujo × 1,06; pico +150; caída +0,15; −2 kg | De par: × 0,97; −150; −0,12 | Grito y punta, o empuje grave |
| Radiador | Grande: enfría × 1,10; +12 kg; CdA +0,045 | Compacto: × 0,84; −14 kg | Gas a fondo o ligereza |
| Neumáticos | Tacos: +18 kg | Blandos: −3 kg | Ver terrenos |
| Grupo final | Corto: 4,75 | Largo: 4,25 (serie 4,5) | Trepa o corre |
| Suspensión | Alta: +6 cm; rigidez × 0,90 | Baja: −2,5 cm; × 1,19 | Pasa surcos, o gira plano y sella el aire |
| Diferencial | Autoblocante: b 0,3; giro −6 %; +6 kg | Bloqueado: b 1; giro −12 %; +9 kg (serie b 0) | Sale del barro, pero gira peor |

**Aerodinámica (4).** Del. y Tras. son coeficientes de carga; CdA es resistencia. La base,
sin alerón, es −0,10 / −0,40 / 0,80: a alta velocidad el coche se levanta.

| Pieza | Del. | Tras. | CdA | Peso y refrigeración | Se nota en |
|---|---|---|---|---|---|
| **Alerón** bajo (serie), 0–12°, sale a 4° | −10 % de su carga | +0,03 por grado | 0,01 + 0,00065·a² | — | Trasera algo suelta |
| Alerón alto, 0–20° | −10 % de su carga | +0,05 por grado | 0,04 + 0,00095·a² | +13 kg | Trasera clavada; el morro puede irse |
| Sin alerón | 0 | 0 | 0 | −5 kg | Más punta; la trasera flota |
| **Splitter** largo | +0,55 | 0 | +0,08 | +10 kg; −2 cm de altura libre | Morro que muerde; roza en barro |
| Defensa corta | −0,05 | 0 | +0,05 | +14 kg; +1,5 cm; enfría × 1,01 | Pasa surcos |
| **Capó** con salidas | +0,05 | 0 | +0,07 | Enfría × 1,05; el alerón entra antes en pérdida | Gas a fondo más tiempo |
| Capó liso | 0 | 0 | −0,035 | −2 kg; enfría × 0,93 | Más punta, más calor |
| **Bajos** planos | +0,05 | +0,20 | −0,03 | +14 kg; enfría × 0,97; −2 cm | Pegado al suelo; sufre en surcos |
| Protector de acero | 0 | 0 | 0 | +12 kg; mitad de pérdida al rozar | Barro sin miedo |

Por encima de 16° el alerón entra en **pérdida** (14° con capó con salidas): cada grado extra
de ángulo resta 0,10 de carga y sigue sumando resistencia.

### Lanzamiento: 18 huecos más (36 en total)

| Hueco | Elección y dato que cambia |
|---|---|
| Bloque | Reforzado: más par límite y peso / ligero |
| Bielas | Forjadas: más par límite e inercia / ligeras: más rpm límite |
| Muelles de válvula | Duros: más rpm límite, −2 % par / blandos |
| Inyección | Grande: más caudal, tosca abajo / fina |
| Centralita | Mezcla rica: menos calor y par / pobre |
| Turbo | Sin turbo / pequeño: 0,4 bar desde 2.200 rpm / grande: 0,9 desde 3.800, con retraso |
| Engrase | Cárter profundo: aguanta pendientes, resta altura / plano |
| Embrague | Duro: transmite más, brusco / progresivo |
| Caja | Marchas juntas / separadas |
| Amortiguadores | Firmes: precisión / suaves: contacto |
| Frenos | Grandes: frenan más, pesan / pequeños |
| Llantas | Anchas: agarre firme / estrechas: cortan barro |
| Paneles | Ligeros: aceleran / con lastre: tracción |
| Difusor | Grande: Tras. +0,50; CdA +0,02; +5 kg; −3 cm / corto: Tras. −0,05; +2 cm |
| Faldones | Bajos: carga de bajos y difusor × 1,25; −4 cm; +4 kg / recortados: × 0,90; +2 cm |
| Deflectores | Grandes: Del. +0,35; CdA +0,06; +2 kg / sin ellos: CdA −0,02; −1 kg |
| Retrovisores | Afilados: CdA −0,06; Tras. −0,04 / con canal: CdA +0,02; enfría × 1,06 |
| Parrilla | Abierta: enfría × 1,15; CdA +0,04 / cerrada: × 0,85; −0,05 |

Pintura, vinilos y luces son estética y lo dicen: no fingen mejorar nada.

### Cálculo (funciones puras, unidades SI)

```
V     = 2.0 · m_cigüeñal                 -- litros
pico  = 3800 + Σ Δpico;  caída = 0.45 + Σ Δcaída
Q     = 11400 · Π flujo;  corte = 6200 · m_corte;  x = n / pico
forma = 1 − (n < pico ? caída : 0.9) · (x − 1)²       -- mínimo 0.2
aire  = min(1, Q·(1+boost) / (V·n))
comp  = 1 + 0.04·(C − 9.5)
picado = max(0, 0.14·(C−9.5) + 0.6·boost + 0.04·max(0, temp−95) − margenBujía)
det   = max(0.75, 1 − 0.5·picado)
Par(n) = 180·(V/2)·comp·m_par·m_bujía·m_filtro·forma·aire·det·(1+0.7·boost)
CV    = Par·n / 7024                     -- Par = 0 si n > corte; cae en el último 2 %
                                         -- m_bujía: entera hasta 2500 rpm, nada desde 3000

n       = max(n_rueda, 2000·gas)         -- embrague automático
F_motor = Par·gas·marcha·final·0.85/0.35 -- marchas 3.0, 1.9, 1.3, 1.0; 0.3 s sin empuje al cambiar
masa    = 1150 + Σ Δkg;  masa_ef = masa + inercia·(marcha·final/0.35)²

-- aerodinámica: aero(ficha, v), la misma función en túnel, carrera e IA
q       = 0.6·v²
suelo   = 1 − 0.05·Δsuspensión_cm        -- de 0.6 a 1.3; multiplica Del y Tras
                                         -- de splitter, bajos y difusor
D_del   = 2.5·q·Σ Del;  D_tras = 2.5·q·Σ Tras     -- 2.5 exagera a propósito
F_aire  = q·CdA
N_del   = N0_del + D_del;  N_tras = N0_tras + D_tras      -- N0 = medio peso por eje
c_del   = N_del/N0_del;  c_tras = N_tras/N0_tras
c       = 0.8·min(c_del, c_tras) + 0.2·max(c_del, c_tras)   -- manda el eje más débil
a_lat   = μ·9.81·cos θ·giro·(1 − 0.01·Δsuspensión_cm)·c     -- el coche alto se inclina
balance = c_del / c_tras

μ       = agarre·(1 − 0.12·bache·rigidez)         -- el muelle duro pierde contacto
F_eje   = 2·min(izq,der) + b·|izq − der|          -- μ·N de cada lado; más desigual con rigidez
F_útil  = F_motor si cabe en (1 − 0.1·patina)·agarre, con ayuda
                                         -- sin ayuda cabe todo; si patina, (1 − 0.2·patina)·agarre
altura  = 22 + Δsuspensión + Δpiezas     -- cm libres
roce    = 45 N por cada cm de surco que supere la altura, hasta 1000; mitad con protector
F_resist = masa·9.81·(sen θ + rodadura·cos θ) + F_aire + roce
Fx² + Fy² ≤ (μ·N)²                       -- acelerar quita giro

calor  = 0.9·kW·m_calor;  enfría = 0.40·Π refrigeración·(0.5 + v/15)·(temp − 25)
temp  += (calor − enfría)/30 · dt        -- salida a 80 °C
temp > 115 → par × 0.6 hasta bajar de 105
```

- `balance` < 0,95: **subviraje**, el volante pierde hasta un 30 % de respuesta. > 1,05:
  **sobreviraje**, la trasera desliza; la ayuda de estabilidad evita el trompo y resta velocidad.
- Lanzamiento añade `esfuerzo = max(par/parLímite, n/rpmLímite)`. Sobre 1 llena un medidor;
  lleno, el par queda en × 0,7 esa carrera. Nada se rompe ni se paga por reparar.

| Terreno | De serie | Tacos | Blandos | Rodadura | Reparto entre lados | Bache | Polvo |
|---|---|---|---|---|---|---|---|
| Tierra firme (μ) | 0,95 | 0,93 | 0,97 | 0,03 | 46/54 | 0,3 | 0 |
| Grava | 0,80 | 0,82 | 0,74 | 0,08 | 44/56 | 0,4 | 0,3 |
| Barro | 0,62 | 0,67 | 0,57 | 0,12 | 38/62 | 0,6 | 1 |
| Roca | 1,00 | 0,97 | 1,03 | 0,02 | 47/53 | 0,2 | 0 |

La nieve será otra fila, no código nuevo.

### Casos de prueba (±2 %, sin picado, filtro limpio)

| Montaje | Par a 2.000 rpm | Par máximo | Potencia | CV/t |
|---|---|---|---|---|
| **Serie** | 162 Nm | 180 a 3.800 | 117 CV | 102 |
| **Trepador**: cigüeñal largo; levas, escape y admisión de par; culata fina; bujías calientes | 209 | 211 a 2.500 | 108 CV | 94 |
| **Revolucionado**: cigüeñal corto, alta compresión, culata grande, levas de alta, admisión corta, filtro directo, bujías frías, escape libre | 114 | 176 a 4.900 | 146 CV | 128 |

| Aerodinámica a 33 m/s (119 km/h) | Eje delantero | Eje trasero | Balance |
|---|---|---|---|
| Serie, alerón a 4° | −3 % | −8 % | 1,05: trasera suelta |
| Solo alerón alto a 16° | −5 % | +12 % | 0,85: el morro se va |
| Alerón alto a 12°, splitter y bajos planos | +12 % | +11 % | 1,01 |

### Comprobación del equilibrio

Todo sale del modelo en Luau (`src/shared`), ejecutado con lune desde `roblox/`:

| Script | Qué comprueba |
|---|---|
| `lune run pruebas/probar.luau` | Casos de arriba, El Escalón, atajo, temperatura, atascos, grados, datos inválidos y caja negra |
| `lune run pruebas/equilibrio.luau` | Las 36 variantes sueltas y las 612 parejas |
| `lune run pruebas/montajes.luau` | Mejor montaje por pista, y coche frente a manos |
| `lune run pruebas/exportar.luau` | Genera `export/modelo.json` para la versión web. Repetir tras tocar un valor |

Segundos ganados (−) o perdidos (+) al poner una sola pieza en Serie, en las pistas virtuales
**lenta / mixta / rápida**, que Serie completa en 117,9, 87,6 y 105,3 s:

| Hueco | Variante A | Variante B |
|---|---|---|
| Cigüeñal | largo: −1,49 / +0,69 / −0,04 | corto: +1,80 / −0,24 / −0,32 |
| Pistones | alta: +2,65 / +1,34 / −0,53 | baja: −0,08 / +0,20 / +0,46 |
| Culata | grande: +0,33 / +0,18 / −0,63 | fina: −0,24 / +0,45 / +0,16 |
| Levas | par: −0,61 / +0,73 / +0,89 | alta: +0,74 / −0,42 / −0,99 |
| Volante motor | ligero: −0,22 / +1,53 / −0,27 | pesado: −0,08 / −0,64 / +0,45 |
| Admisión | larga: −0,88 / +0,23 / −0,09 | corta: +0,23 / +0,18 / −0,63 |
| Filtro | directo: −0,13 / +0,72 / −0,09 | elevado: +0,13 / −0,19 / −0,11 |
| Bujías | frías: −0,77 / +0,04 / +0,19 | calientes: +0,19 / +0,04 / −0,10 |
| Escape | libre: +0,32 / −0,08 / −0,62 | par: −0,21 / +0,70 / +0,40 |
| Radiador | grande: −0,51 / +0,11 / +0,39 | compacto: +3,20 / +1,45 / −0,20 |
| Neumáticos | tacos: +1,58 / −3,20 / +1,04 | blandos: −0,90 / +3,58 / −1,03 |
| Grupo final | corto: −2,02 / +0,70 / −0,38 | largo: +2,41 / −0,18 / +0,15 |
| Suspensión | alta: +2,01 / −1,53 / +1,50 | baja: −0,58 / +3,11 / −0,73 |
| Diferencial | autoblocante: +2,42 / −1,59 / +1,65 | bloqueado: +4,88 / −2,10 / +3,45 |
| Alerón | alto: +0,57 / +0,51 / −0,34 | sin alerón: −0,20 / +0,09 / +0,53 |
| Splitter | largo: +0,58 / +0,95 / −0,49 | defensa corta: +0,48 / −0,66 / +0,51 |
| Capó | salidas: −0,57 / +0,05 / +0,27 | liso: +1,37 / +0,48 / −0,20 |
| Bajos | planos: +1,11 / +1,52 / −1,41 | protector: +0,52 / −0,67 / +0,17 |

| Aceptación | Resultado simulado |
|---|---|
| Cada variante mejora alguna pista y ninguna las tres | Sí, sobre Serie, y se mantiene con la mitad de paso. La victoria más pequeña es de 0,08 s |
| Mueve 0,4 s o más (piezas pequeñas, 0,15) | Sí, las 36 |
| Parejas | 18 de 612 mejoran las tres pistas; la mejor, 0,48 s o más en cada una (levas de alta y admisión larga) |
| Mejor montaje distinto en cada pista | Sí: 5,7, 6,3 y 6,1 % más rápido que Serie |
| Alerón ideal | 8°, 4° y 10° con el resto de serie |
| Nadie atascado | El peor montaje arranca parado en cualquier tramo de la ruta fácil; el más justo, con un 6 % de margen |
| Temperatura | Serie llega a 106 °C; Revolucionado con radiador compacto supera 115 |
| Tope frente a serie, categoría C, mismo piloto | 6,5 % de media |
| Experto frente a medio | 12,1 %: los pilotos simulados están **ajustados** para dar esa cifra |
| Victorias, con un 3,5 % de variación supuesta entre carreras | Experto con serie a medio con tope, 84 %; tope a igual habilidad, 91 %; experto con tope a medio con serie, 100 % |

**Lo que hay que saber:**

- Culata grande y admisión larga están en los tres mejores montajes, aunque sueltas pierdan en
  alguna pista. Son las primeras candidatas a otro ajuste.
- Sobre Trepador o Revolucionado, nueve cambios mejoran las tres pistas: casi todos devuelven a
  un montaje extremo parte de lo que le falta.
- Sin turbo, el máximo es de unos 132 CV/t en grado 1 y 146 en grado 3. Con estos valores A y S
  dependen del turbo: `economia.md` usa los antiguos y hay que recalcularla.
- Para cumplir hubo que salir de los rangos previstos en la carga de los bajos planos y del capó con
  salidas, y en el CdA de alerón, defensa, capó con salidas y radiador grande.

**Qué debe conseguir** cada parámetro si se vuelve a ajustar:

| Parámetro | Valor | Rango | Qué debe conseguir |
|---|---|---|---|
| Primera marcha | 3,0 | 2,6–3,2 | Trepador gana en la pista lenta |
| Pausa al cambiar | 0,3 s | 0,3–0,6 | Elegir grupo final importa |
| Caída de culata, admisión y escape abiertos | Tabla | 0,05–0,20 | No ganan siempre |
| Aire disponible Q | 11.400 | 10.500–11.600 | El flujo sirve solo arriba |
| Inercia térmica; enfriamiento | 30; 0,40 | 30–80; 0,35–0,65 | Serie llega a 98–106 °C; Revolucionado con radiador compacto supera 115 |
| Pérdida del filtro directo | 12 % | 12–30 % | Malo en barro, bueno en roca |
| Giro con diferencial | −6 / −12 % | 6–14 / 12–25 % | Malo en horquillas |
| Agarres | Tabla | ±10 % | Ningún montaje queda atascado |
| Exageración aerodinámica | 2,5 | 1,5–3 | Se nota en La Cresta, no en El Escalón |

**Supuestos que solo confirmará conducir:** cambio automático, reparto de peso entre lados, baches,
roce en surcos, inclinación del coche alto y pilotos. Una diferencia de una décima existe en el
simulador, pero nadie la notará al volante: ahí la enseñan la caja negra y los medidores.

## Taller en el móvil

| Estado | Qué ve y hace |
|---|---|
| Coche entero | Gira con un dedo. Cuatro zonas: motor, ruedas, carrocería y aire |
| Capó | La cámara baja en 0,8 s; medio bloque cortado deja ver los pistones |
| Despiece | Las piezas se separan por su eje. Máximo 6 etiquetas; zona táctil de 48 px o más |
| Pieza | Queda sola y grande. Bandeja con sus variantes |
| Comparación | Cuatro barras: empuje, punta, peso y calor. La curva nueva se dibuja sobre la vieja |
| Montaje | Arrastrar o tocar Montar. Encaja en 0,6 s con golpe metálico |
| Arranque | Mantener Arrancar y acelerar: pistones y curva se mueven en directo |

- El sonido sale del modelo: tono según rpm, petardeo con picado. En carrera el motor asoma por
  el capó y enrojece.
- Deshacer siempre visible. Al desconectar, queda la última pieza confirmada. El servidor valida
  propiedad, hueco y ángulo. Nada cambia en carrera.
- **Aceptación:** de abrir el capó a oír el cambio, 12 s o menos de mediana; 9 de 10 personas
  nuevas cambian una pieza sin ayuda; 30 fps en un móvil modesto.

## Túnel de viento

**Decisión:** cuánta carga llevar en la pista elegida y cómo repartirla entre morro y trasera,
pagando velocidad, peso y altura.

| Paso | Qué ve y hace |
|---|---|
| 1. Encender | Arranca un ventilador gigante y el barro de la última carrera sale volando |
| 2. Soplar | Un pulgar sube el viento de 0 a 160 km/h. El coche se agacha o se levanta |
| 3. Humo | Un dedo mueve la lanza y las líneas recorren el coche. En pérdida, se rompen tras el alerón |
| 4. Presión | Botón de colores: rojo empuja, azul succiona |
| 5. Ajustar | Arrastra el propio alerón para inclinarlo, o cambia piezas sin salir |
| 6. Equilibrar | Dos básculas bajo los ejes y una burbuja central. Verde entre 0,95 y 1,05. Un muelle estirado enseña la resistencia |
| 7. Probar | «Probar en La Cresta»: 15 s de curva rápida |

**Por qué divierte:** todo responde al dedo, el punto dulce se ve romperse y se comprueba
conduciendo. Solo hay tres lecturas: carga delantera, trasera y punta estimada. Reto: equilibrar
un coche prestado con tres cambios.

**Qué es real:** cargas, resistencia, pérdida y balance salen de `aero(ficha, v)`, igual que en
carrera. El humo y los colores son una **representación**, no un cálculo de fluidos: 12 curvas
cuya altura, separación y temblor obedecen al modelo. El juego lo dice.

**Casos límite:** es local e individual, gratis y sin colas. Se prueban piezas que aún no se
tienen, pero al salir vuelve el último montaje propio confirmado. En móviles modestos, 6 líneas.

**Aceptación:** la misma ficha y velocidad dan cifras idénticas en túnel y carrera; 8 de 10
personas nuevas llegan al verde en 60 s; 30 fps.

## Conducción y carrera

**Controles:** pulgar izquierdo, dirección; derecho, gas y freno analógicos. Cambio automático.
Recolocar cuesta 3 s. La ayuda de tracción aprovecha el 90 % del agarre; sin ella, hasta el 100 %.

**Pista del prototipo:** 1,1–1,4 km según la ruta. Simulado con el coche de serie: 70 s ideales y 82 s con un
piloto medio, no los 100 s previstos.

| Sector | Trazado | Premia |
|---|---|---|
| 1. El Escalón, 350 m | Firme. Horquillas cada 40–60 m. Rampas directas del 40 % o rodeo al 20 % | Par y marchas |
| 2. El Barrizal, 350 m | Barro al 9 % (300 m) con carril de grava más largo y sin surcos (rodadura 0,08). Atajo de 150 m con 80 m al 28 % | Neumáticos, altura y gas fino. El atajo pide tacos o autoblocante |
| 3. La Cresta, 700 m | Roca. Bajada del 4 % para lanzarse, tres curvas de 90–140 m de radio y frenada final. 28–38 m/s | Potencia, refrigeración, aerodinámica y trazada |

A 10 m/s la aerodinámica apenas actúa: en los sectores 1 y 2 solo estorban su peso y su altura.

**Estados:** Inscripción → Preparación (30 s: ver surcos y cambiar piezas) → Salida → Carrera →
Resultado y caja negra → Repetir. Hasta 6 por carrera y 12 por servidor.

### Categorías [P]

| Categoría | Límite CV/t | Grado máximo de pieza |
|---|---|---|
| C | 115 | 1 |
| B | 150 | 2 |
| A | 200 | 3 |
| S | Libre | 3 |

- **Por qué el tope de grado:** neumáticos, diferencial, suspensión y aerodinámica mejoran sin
  subir CV/t. Sin tope, en C ganaría la cartera.
- Una pieza superior sigue montada y **rinde como el tope**. Un coche entra en una categoría si
  sus CV/t, calculados por el servidor con ese tope, no pasan del límite.
- **La carga aerodinámica no cuenta para la categoría:** ya se paga en peso, altura y velocidad, y
  el tope de grado la limita.
- El taller muestra categoría y grado efectivo. El prototipo usa una sola parrilla y grado 1.
- **Aceptación:** en C, la misma ficha en grado 1 y en grado 3 da el mismo tiempo simulado.

| Caso límite | Regla |
|---|---|
| Desconexión | Abandono; los demás siguen. Conserva lo ganado |
| Novato junto a veterano | Categorías distintas; en paseo el veterano puede remolcar |
| Volcado o atascado 4 s | Se ofrece Recolocar |
| Coches superpuestos | Sin choques; el rival cercano se vuelve translúcido |
| Trampas | Puntos de control en orden y al menos el 90 % del tiempo ideal por la mejor ruta |

### Coche y habilidad: objetivos

Misma pista y categoría. «Tope» es el mejor montaje permitido en ella.

| Comparación | Objetivo |
|---|---|
| Experto (mejor 10 %) frente a medio, mismo coche | 12 % más rápido |
| Tope frente a serie, mismo piloto | 6 % más rápido |
| Experto con serie contra medio con tope | Gana al menos el 75 % |
| Misma habilidad, tope contra serie | Gana el tope al menos el 85 % |
| Experto con tope contra medio con serie | Gana al menos el 95 %: domina |

Se comprueba con pilotos simulados y luego reales. Nunca hay ayudas ocultas.

## Sistemas propios

### Caja negra

- La pista se guarda en tramos de 10 m: pendiente, terreno, radio y ruta.
- `simular(coche, pista)` da la velocidad ideal: acelera hacia delante y limita curvas y
  frenadas hacia atrás.
- Destreza: `e = v_jugador / v_ideal`, de 0,3 a 1,1. Tiempo con otra pieza:
  `Σ 10 / (e · v_ideal_nueva)`. Se prueban todas, y el alerón de 2° en 2°.
- «Manos» = tiempo real − ideal actual. «Coche» = ideal actual − ideal del mejor montaje que ya
  posee en esa categoría.
- Muestra una frase: «La Cresta: 0,9 s. El morro se iba. Baja el alerón 4°». Si conducir mejor
  da más, lo dice. Siempre pone «estimado» y **nunca** un botón de compra con Robux.
- Con abandono o más de dos recolocaciones, solo tiempos por sector.
- **Aceptación:** el cambio aconsejado mejora de verdad al menos el 80 % de las veces.

### La montaña recuerda

- Solo en barro. Cuadrícula de 2 × 2 m con huella `h` de 0 a 1 (1 = 25 cm).
- Por paso de rueda: `h += 0,04 · (N/N0) · (1 + 2·deslizamiento)`, deslizamiento de 0 a 1.
- `h` de 0,2 a 0,5: agarre × 1,10. Sobre 0,6: rodadura 0,18. Si supera la altura libre (22 cm de
  serie), el coche roza y pierde 500 N.
- La lluvia, cada 20 minutos, anunciada y nunca en carrera, reduce `h` a la mitad.
- Huella inicial igual para todos; clasificaciones con montaña limpia. Un servidor vacío empieza
  con la huella del día.
- El servidor guarda y envía cambios cada segundo; el dibujo es local.
- **Aceptación:** la línea rápida se desplaza al menos 2 m tras 30 pasadas.

### Cordada

- En paseo libre y evento propio. Ambos aceptan; tensión máxima de 6.000 N.
- La Pared: barro al 60 % con tres repisas y poleas. Uno tira por el llano mientras el otro sube;
  luego tira el de arriba. En solitario, un cabrestante fijo más lento.
- Si uno se va, la cuerda desaparece y el otro baja frenado a la última repisa.
- **Aceptación:** dos novatos la superan en menos de 4 minutos; soltar nunca lanza un coche.

## Si está solo

- **Rivales:** tres, con destreza 0,80, 0,90 y 0,97, siempre rotulados «IA». Usan `simular`.
- **Fantasmas:** el propio, el de la pieza aconsejada y, en lanzamiento, el de alguien un 2–5 %
  más rápido.
- **Salida:** en 5 s si está solo; con gente, 20 s y la IA completa la parrilla.
- **Aceptación:** nunca más de 10 s entre pedir carrera y conducir.

## Motivos para volver y progresión

| Momento | Se abre | Por qué vuelve |
|---|---|---|
| Minuto 5 | Primeras variantes y túnel | Batir El Escalón, domar La Cresta |
| Día 1 | Cordada, guardar montajes | Consejo pendiente y fantasma por batir |
| Días 2–7 | Categoría B y grado 2 | Montaña distinta cada día; reto con amigos |
| Semanas 2–4 | Categoría A, turbo, grado 3, segundo coche | Otra carrocería que equilibrar |
| Meta larga | Categoría S | Colección y clasificación |
| Cada semana | **Motor sellado**: mismo coche para todos | Demostrar manos sin esperar a S |

Los plazos dependen del tiempo jugado. Según `economia.md`, sin pagar se es competitivo en S
hacia el **día 24 con 45 min diarios** y el **48 con 15**. La interfaz nunca promete una fecha.

## Fases

| Fase | Función | Señal que mejora |
|---|---|---|
| **Prototipo** | Introducción y taller con 18 huecos | Rebote |
| | Túnel: viento, humo, básculas, alerón y prueba | Tiempo, entrada |
| | Montaña, IA, fantasma propio y caja negra básica | Tiempo, retención |
| **Lanzamiento** | 36 huecos, grados, dos coches, categorías | Retención, gasto |
| | Surcos, lluvia, colores de presión, reto del túnel, fantasma con pieza | Retención |
| | Carreras de 6, Cordada, foto de cima | Social, entrada |
| | Guardado, tienda, estética, Motor sellado | Gasto, tiempo |
| **Después 1** | Nieve y segunda montaña | Retención |
| **Después 2** | *Puertas*: rutas con 5–12 puertas en montañas existentes | Social |
| **Después 3** | Editor completo, con prueba, publicación y denuncias | Social, tiempo |

| Paso (umbrales míos, a revisar) | Condición |
|---|---|
| De modelo a interfaz | La simulación cumple la aceptación del modelo, con aerodinámica |
| A lanzamiento | Con 15 personas ajenas y sin premios: el 60 % repite 3 veces, el 70 % distingue a ciegas Trepador de Revolucionado y el 70 % nota en La Cresta el coche equilibrado frente al de serie |
| A los 18 huecos nuevos | Cada uno supera la simulación antes de modelarse en Blender |
| A nieve | El 15 % de nuevos sigue activo entre los días 2 y 7; 10 carreras por activo y semana |
| A Puertas | El 40 % de activos corre en ambas montañas |
| A editor | El 10 % crea una ruta y el 40 % corre rutas ajenas |

Pistas, terrenos y piezas son datos con identificador y versión; el coche, una ficha
`hueco → pieza, grado, ajuste`.

## Modelos del prototipo (Blender)

Presupuestos míos, por medir en móvil. Límite por malla:
[20.000 triángulos](https://create.roblox.com/docs/onboarding/artists), según un resumen de búsqueda.

| Objeto | Mallas | Triángulos |
|---|---|---|
| Motor completo de taller | Una por hueco, más bloque cortado; pistón, biela y válvula repetidos | 30.000 |
| Carrocería | Cuerpo, capó, puertas, interior simple | 8.000 |
| Kit aerodinámico | 4 huecos × 3 variantes | 500–1.500 cada una |
| Ruedas y suspensión | Una rueda por neumático, repetida 4 veces | 1.500 por rueda |
| Coche en carrera | Versión unida, con motor simplificado | 12.000 propio; 5.000 cada rival |
| Taller y túnel | Módulos repetidos, ventilador, básculas | 15.000 |
| Montaña | Terreno de Roblox, rocas, vegetación y banderas | 25.000 visibles |

- Máximo en pantalla: 60.000 en taller y 80.000 en carrera. Una textura de 1.024 px para el
  motor y otra para el coche.
- Cada variante se distingue por **silueta**. Origen en su punto de montaje o bisagra.
- Orden: carrocería, rueda, bloque, culata, alerón y resto. Lo que falte usa primitivas.
- Sonido con licencia: motor (2 bucles), arranque, encaje, petardeo, barro, derrape y viento.

**Medir:** introducción, piezas, túnel, sectores y ruta, consejo seguido, invitación y compra.
