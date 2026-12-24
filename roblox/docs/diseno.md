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
la bujía rota (par × 0,70) hay 3.950 N como máximo; reparado, 5.070 N desde 2.000 rpm. El
agarre permite 6.800 N. Tras tres fallos ya reparado, se señala el rodeo.

## Modelo de piezas

Cada hueco tiene la pieza de serie y dos variantes opuestas. Se conservan para siempre, se
cambian gratis y **valen para los dos coches**; cada coche guarda su propio montaje.

**Grados 1 a 3** (lanzamiento): el catálogo marca cada dato como beneficio, contrapartida o
neutro. Sobre la diferencia con la serie, cada grado suma un 25 % al beneficio y quita un 20 %
a la contrapartida. Lo neutro no cambia; si no hay beneficio puro, da un 1 % de par.

### Prototipo: 18 huecos

**Motor (10), y transmisión y rodadura (4)**

| Hueco | Variante A | Variante B | Se nota en |
|---|---|---|---|
| Cigüeñal | Largo: cilindrada × 1,10; corte × 0,92 | Corto: × 0,93; × 1,08 | Empuje o estirada |
| Pistones | Alta compresión: 11,0; calor × 1,12 | Baja: 8,5 (serie 9,5) | Fuerza o aguante |
| Culata | Grande: flujo × 1,15; pico +200; caída +0,12 | Fina: × 0,92; caída −0,05 | Aire arriba o respuesta abajo |
| Levas | De par: pico −500; caída −0,10 | De alta: +900; +0,20 | Trepa o «despierta» arriba |
| Volante motor | Ligero: inercia 0,07; −5 kg; patina × 1,3 | Pesado: 0,20; +7 kg (serie 0,12) | Sube vivo o guarda impulso |
| Admisión | Larga: pico −300; par × 1,03; flujo × 0,97 | Corta: +300; × 1,08; caída +0,08 | Salida de curva o velocidad |
| Filtro | Directo: flujo × 1,06; pierde 20 % de par en barro | Elevado: × 0,97; no pierde; +3 kg (serie pierde 8 %) | Potencia limpia o constante |
| Bujías | Frías: margen 0,45; par × 0,95 bajo 2.500 rpm | Calientes: 0,10; × 1,03 (serie 0,20) | Aguanta calor o responde abajo |
| Escape | Libre: flujo × 1,10; pico +200; caída +0,08; −6 kg | De par: × 0,93; −200; −0,05 | Grito y punta, o empuje grave |
| Radiador | Grande: enfría × 1,35; +9 kg; CdA +0,03 | Compacto: × 0,80; −5 kg | Gas a fondo o ligereza |
| Neumáticos | Tacos: +16 kg | Blandos: −6 kg | Ver terrenos |
| Grupo final | Corto: 5,1 | Largo: 3,6 (serie 4,3) | Trepa o corre |
| Suspensión | Alta: +6 cm; rigidez × 0,80 | Baja: −4 cm; × 1,30 | Pasa surcos, o gira plano y sella el aire |
| Diferencial | Autoblocante: b 0,5; giro −10 %; +6 kg | Bloqueado: b 1; giro −18 %; +9 kg (serie b 0) | Sale del barro, pero gira peor |

**Aerodinámica (4).** Del. y Tras. son coeficientes de carga; CdA es resistencia. La base,
sin alerón, es −0,10 / −0,40 / 0,80: a alta velocidad el coche se levanta.

| Pieza | Del. | Tras. | CdA | Peso y refrigeración | Se nota en |
|---|---|---|---|---|---|
| **Alerón** bajo (serie), 0–12°, sale a 4° | −10 % de su carga | +0,03 por grado | 0,01 + 0,0003·a² | — | Trasera algo suelta |
| Alerón alto, 0–20° | −10 % de su carga | +0,06 por grado | 0,03 + 0,0006·a² | +9 kg | Trasera clavada; el morro puede irse |
| Sin alerón | 0 | 0 | 0 | −3 kg | Más punta; la trasera flota |
| **Splitter** largo | +0,70 | 0 | +0,06 | +5 kg; −4 cm de altura | Morro que muerde; roza en barro |
| Defensa corta | −0,05 | 0 | +0,03 | +4 kg; +3 cm; enfría × 1,05 | Pasa surcos |
| **Capó** con salidas | +0,15 | 0 | +0,04 | Enfría × 1,20; el alerón entra antes en pérdida | Gas a fondo más tiempo |
| Capó liso | 0 | 0 | −0,04 | −2 kg; enfría × 0,88 | Más punta, más calor |
| **Bajos** planos | +0,15 | +0,35 | −0,05 | +8 kg; enfría × 0,90; −2 cm | Pegado al suelo; sufre en surcos |
| Protector de acero | 0 | 0 | 0 | +14 kg; mitad de pérdida al rozar | Barro sin miedo |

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
Q     = 11000 · Π flujo;  corte = 6200 · m_corte;  x = n / pico
forma = 1 − (n < pico ? caída : 0.9) · (x − 1)²       -- mínimo 0.2
aire  = min(1, Q·(1+boost) / (V·n))
comp  = 1 + 0.04·(C − 9.5)
picado = max(0, 0.15·(C−9.5) + 0.6·boost + 0.04·max(0, temp−95) − margenBujía)
det   = max(0.75, 1 − 0.5·picado)
Par(n) = 180·(V/2)·comp·m_par·m_bujía·m_filtro·forma·aire·det·(1+0.7·boost)
CV    = Par·n / 7024                     -- Par = 0 si n > corte

n       = max(n_rueda, 2000·gas)         -- embrague automático
F_motor = Par·gas·marcha·final·0.85/0.35 -- marchas 3.0, 1.9, 1.3, 1.0
masa    = 1150 + Σ Δkg;  masa_ef = masa + inercia·(marcha·final/0.35)²

-- aerodinámica: aero(ficha, v), la misma función en túnel, carrera e IA
q       = 0.6·v²
suelo   = 1 − 0.05·Δaltura_cm            -- de 0.6 a 1.3; multiplica Del y Tras
                                         -- de splitter, bajos y difusor
D_del   = 2.5·q·Σ Del;  D_tras = 2.5·q·Σ Tras     -- 2.5 exagera a propósito
F_aire  = q·CdA
N_del   = N0_del + D_del;  N_tras = N0_tras + D_tras      -- N0 = medio peso por eje
c_del   = N_del/N0_del;  c_tras = N_tras/N0_tras
a_lat   = μ·9.81·giro·min(c_del, c_tras)          -- manda el eje más débil
balance = c_del / c_tras

F_eje   = 2·min(izq,der) + b·|izq − der|          -- μ·N de cada rueda, ya con carga
F_útil  = F_motor si cabe en el agarre; si patina, 0.8·agarre
F_resist = masa·9.81·(sen θ + rodadura·cos θ) + F_aire
Fx² + Fy² ≤ (μ·N)²                       -- acelerar quita giro

calor  = 0.9·kW·m_calor;  enfría = 0.50·Π refrigeración·(0.5 + v/15)·(temp − 25)
temp  += (calor − enfría)/50 · dt        -- salida a 80 °C
temp > 115 → par × 0.6 hasta bajar de 105
```

- `balance` < 0,95: **subviraje**, el volante pierde hasta un 30 % de respuesta. > 1,05:
  **sobreviraje**, la trasera desliza; la ayuda de estabilidad evita el trompo y resta velocidad.
- Lanzamiento añade `esfuerzo = max(par/parLímite, n/rpmLímite)`. Sobre 1 llena un medidor;
  lleno, el par queda en × 0,7 esa carrera. Nada se rompe ni se paga por reparar.

| Terreno | De serie | Tacos | Blandos | Rodadura |
|---|---|---|---|---|
| Tierra firme (μ) | 0,95 | 0,86 | 1,00 | 0,03 |
| Barro | 0,62 | 0,74 | 0,52 | 0,12 |
| Roca | 1,00 | 0,88 | 1,12 | 0,02 |

La nieve será otra fila, no código nuevo.

### Casos de prueba (±2 %, sin picado, filtro limpio)

| Montaje | Par a 2.000 rpm | Par máximo | Potencia | CV/t |
|---|---|---|---|---|
| **Serie** | 162 Nm | 180 a 3.800 | 117 CV | 102 |
| **Trepador**: cigüeñal largo; levas, escape y admisión de par; culata fina; bujías calientes | 206 | 209 a 2.500 | 98 CV | 85 |
| **Revolucionado**: cigüeñal corto, alta compresión, culata grande, levas de alta, admisión corta, filtro directo, bujías frías, escape libre | 106 | 177 a 5.400 | 160 CV | 140 |

| Aerodinámica a 33 m/s (119 km/h) | Eje delantero | Eje trasero | Balance |
|---|---|---|---|
| Serie, alerón a 4° | −3 % | −8 % | 1,06: trasera suelta |
| Solo alerón alto a 16° | −6 % | +16 % | 0,81: el morro se va |
| Alerón alto a 12°, splitter y bajos planos (con `suelo` = 1) | +20 % | +19 % | 1,00 |

### Fallos medidos y respuesta

Simulado con `herramientas/modelo_piezas.py` y `probar_ajustes.py` sobre los valores
**anteriores**; reparto lateral de 38/62 supuesto. **Los valores nuevos no se han simulado.**

| Fallo medido | Cambio |
|---|---|
| Como mucho 20 de 26 variantes movían 0,4 s; 9 ganaban siempre | Contrapartidas más fuertes |
| Trepador perdía en todas las pistas | Primera más larga, horquillas, pausa al cambiar, rampas con rodeo |
| El motor no pasaba de 87 °C | Responde antes al calor |
| Blandos atascados en barro | Más agarre, menos pendiente, carril de grava |
| Agarre insuficiente en El Escalón | Rampa del 40 % |

**Rangos admisibles** para el ajuste del programador:

| Parámetro | Inicial | Rango | Qué debe conseguir |
|---|---|---|---|
| Primera marcha | 3,0 | 2,6–3,2 | Trepador gana en la pista lenta |
| Pausa al cambiar | 0,4 s | 0,3–0,6 | Elegir grupo final importa |
| Caída de culata, admisión y escape abiertos | Tabla | 0,05–0,20 | No ganan siempre |
| Aire disponible Q | 11.000 | 10.500–11.600 | El flujo sirve solo arriba |
| Inercia térmica; enfriamiento | 50; 0,50 | 30–80; 0,35–0,65 | Serie llega a 98–106 °C; Revolucionado con radiador compacto supera 115 |
| Pérdida del filtro directo | 20 % | 12–30 % | Malo en barro, bueno en roca |
| Giro con diferencial | −10 / −18 % | 6–14 / 12–25 % | Malo en horquillas |
| Agarres | Tabla | ±10 % | Ningún montaje queda atascado |
| Exageración aerodinámica | 2,5 | 1,5–3 | Se nota en La Cresta, no en El Escalón |
| Cargas y CdA de piezas | Tabla | ±30 / ±40 % | Ninguna gana en las tres pistas |

**Aceptación**, en pistas lenta, mixta y rápida, sobre Serie, Trepador o Revolucionado y
eligiendo cada coche su mejor ruta:

- Cada variante mejora alguna pista y ninguna mejora las tres.
- Mueven 0,4 s o más en alguna; las piezas pequeñas (bujías, filtro, retrovisores, parrilla,
  deflectores, capó), 0,15 s o más. Si una no llega, se fusiona con otra o se elimina.
- El alerón ideal cambia al menos 4° entre pistas.
- El peor montaje posible termina siempre por la ruta fácil, incluso desde parado.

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

**Pista del prototipo:** 1,4 km, unos 100 s.

| Sector | Trazado | Premia |
|---|---|---|
| 1. El Escalón, 350 m | Firme. Horquillas cada 40–60 m. Rampas directas del 40 % o rodeo al 20 % | Par y marchas |
| 2. El Barrizal, 350 m | Barro al 8 % con carril de grava lento y sin surcos (rodadura 0,08). Atajo al 36 % | Neumáticos, altura y gas fino. El atajo pide tacos o autoblocante |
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
