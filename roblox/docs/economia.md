# Economía del lanzamiento

Fecha: 2026-12-24. Pendiente del visto bueno del dueño: no hay módulos ni productos creados.
**[D]** dato con fuente, **[E]** estimación calculada, **[S]** suposición. R$ = Robux.
Tiempos calculados con `roblox/herramientas/simular_economia.py`; nada se ha probado con jugadores.

## Resumen

- **Una sola moneda, los pernos.** Se ganan corriendo, incluso quedando último, y compran
  piezas, mejoras y estética. No se pueden regalar ni intercambiar.
- **Todo lo que da rendimiento se consigue jugando.** Con 45 minutos al día se tiene un buen
  coche de la categoría máxima en unos 24 días. Quien compra lo típico (448 R$) llega en 13; quien
  compra todo lo permitido, en 7. Llegan al mismo coche, solo antes.
- **Se vende con ganas** tiempo, estética, comodidad y temporada. Primera compra: un kit de 49 R$.
- **Pagar no estropea la carrera ajena.** Se compite por categorías, no hay choques y ninguna
  pieza es exclusiva. Hay un tope semanal de pernos comprados, y falta aprobar un límite de grado
  por categoría.
- **Cambiar piezas, reparar y usar el túnel de viento es gratis.** Los gastos que nunca acaban
  son los grados, los acabados por pieza y el catálogo estético.
- **Dinero:** la hipótesis media da unos 230 USD al mes con 3.000 usuarios diarios; la baja, 4. Lo
  normal en un juego nuevo es parecerse más a la baja. Aquí no hay ninguna promesa.
- **Gasto:** 0 € hasta que el prototipo guste. Después, un máximo de 150 € por etapas y 50 € de reserva.

## Moneda, entradas y salidas

Los **puntos de temporada** no son moneda: solo suben de nivel y no se gastan.

| Entradas | Pernos |
|---|---|
| Carrera completa | 100, más 60/45/30/20/10/0 según el puesto |
| Multiplicador de categoría | C × 1, B × 1,2, A × 1,4, S × 1,6 |
| Tres primeras carreras completas del día | Pagan doble; ayuda a quien juega poco |
| Reto semanal: 10 carreras, solo o con amigos | 1.000 |
| Cumbre en Cordada | 130 a cada uno (fuera de la simulación) |
| Compras con Robux | Ver catálogo |

| Salidas | Pernos | Papel |
|---|---|---|
| Piezas y grados | 276.000 en total | Progresión |
| Segundo coche | 10.000 | Meta intermedia. Las piezas valen para ambos coches **[P]** |
| Acabado de cada pieza: pulido, anodizado y grabado | 600, 1.800 y 4.800 | Gasto largo: 388.800. Solo se ve; luce al abrir el motor |
| Plazas de montaje 5 a 10 (cuatro gratis) | 1.000 a 10.000 | Comodidad: 31.000 |
| Catálogo estético que cambia cada semana | 2.000 a 15.000 | Gasto continuo |
| Humo de color y fuegos en la cima | 200 por uso | Gasto voluntario y social |

Como las piezas son permanentes, el gasto continuo es **estético y voluntario**: nunca
mantenimiento, gasolina, inscripción ni averías. Como no hay mercado entre jugadores, acumular
pernos no encarece nada a otros; el riesgo es que un veterano se quede sin metas.

Los gastos fijos se agotan, sin pagar, el día 465, 232 o 72 (15, 45 o 180 min). El intensivo
que compra lo típico los agota el 37. Para ellos quedan el catálogo, Motor sellado y la montaña
siguiente. Si se aburren, se añaden acabados, no se suben precios.

## Ganancias y protección

El último cobra 100 y el primero 160: perder da el 62 %. Ganar a la IA paga **lo mismo** que
ganar a personas, así que llevar cuentas falsas a perder no aporta nada.

| Trampa | Regla |
|---|---|
| Abandonar y repetir | Se cobra por sector: 15, 25 y 60. Sin puesto, doble ni reto. En C da 26–37 pernos/min; terminar solo da 55–87 **[E]** |
| Quedarse quieto o automatizar | Sin ingresos por tiempo. Hay que pasar los puntos de control; desde la carrera 60 del día se cobra la mitad y se avisa |
| Tiempo imposible | No paga por debajo del 90 % del tiempo ideal, según el diseño |
| Remolcar al mismo amigo | 130, luego 65 y después 0 al día con esa persona; máximo 4 premios diarios |
| Cuentas alternativas | Pernos intransferibles; invitar no da pernos |
| Bajar a C para abusar | Las categorías altas pagan más |

## Coste por pieza

Regla ampliable: **cada hueco pertenece a un sistema y a una clase de precio**. Un hueco nuevo
solo necesita elegir clase. En el simulador es una línea de `HUECOS`.

| Clase | Grado 1 | Grado 2 | Grado 3 | Huecos de lanzamiento |
|---|---|---|---|---|
| Barata | 300 | 450 | 750 | Bujías, filtro, volante, radiador, grupo final, neumáticos, suspensión, amortiguadores, llantas, frenos |
| Media | 800 | 1.200 | 2.000 | Admisión, escape, engrase, centralita, inyección, muelles, embrague, diferencial, paneles |
| Grande | 1.600 | 2.400 | 4.000 | Cigüeñal, pistones, culata, levas, bielas, bloque, caja |
| Turbo pequeño | 5.000 | 5.000 | 8.000 | — |
| Turbo grande | 16.000 | 12.000 | 16.000 | — |

Precio por variante; cada grado se paga después del anterior. La primera variante es gratis
(introducción). Los turbos son caros porque abren las categorías A y S.

**Alerón y aerodinámica:** alerones y difusor, clase media o grande; retoques pequeños, barata. El
**túnel de viento es gratis, sin colas ni límite**, y permite probar piezas que aún no se tienen: ver
el efecto crea el deseo de forma honesta. Su resultado no lleva botón de Robux, igual que la caja
negra.

## Tiempos simulados

Supuestos **[S]**: 4 minutos por carrera contando el taller, puesto medio (+30), 60 % del dinero
hacia la siguiente categoría y 40 % en lo más barato. «Competitivo» = 135 CV/t en B, 180 en A y 211
en S, sobre un máximo de 222 con grado 1. **Típico** = Kit y Pernos × 2 el primer día (448 R$).
**Máximo** = además, el tope semanal de pernos y Fiebre siempre activa.

Día en que se alcanza, para 15 / 45 / 180 min diarios:

| Hito (27 huecos) | Gratis | Típico | Máximo |
|---|---|---|---|
| Entra en B | 4,3 / 2,1 / 0,6 | 1,0 / 0,3 / 0,1 | 0,3 / 0,1 / 0,1 |
| Competitivo en B | 6,8 / 3,2 / 1,0 | 2,8 / 1,1 / 0,3 | 0,3 / 0,1 / 0,1 |
| Competitivo en A | 16 / 7,9 / 2,5 | 9,2 / 3,9 / 1,1 | 3,0 / 1,2 / 0,3 |
| Segundo coche | 28 / 14 / 4,4 | 17 / 7,2 / 2,0 | 7,2 / 4,1 / 1,1 |
| Competitivo en S | 48 / 24 / 7,4 | 30 / 13 / 3,7 | 14 / 7,1 / 2,4 |
| Las 54 piezas | 69 / 34 / 11 | 44 / 19 / 5,3 | 21 / 11 / 3,7 |
| Todo en grado 3 | 193 / 96 / 30 | 127 / 54 / 15 | 70 / 35 / 11 |

Pernos ganados · piezas de 54 · categoría en la que ya entra:

| Perfil | Día 1 | Día 7 | Día 28 |
|---|---|---|---|
| Gratis 15 | 780 · 2 · C | 7.578 · 16 · B | 34.862 · 24 · A |
| Gratis 45 | 1.820 · 4 · C | 15.664 · 23 · B | 74.330 · 42 · S |
| Gratis 180 | 6.734 · 13 · B | 58.278 · 25 · A | 270.448 · 54 · S |
| Típico 15 | 3.670 · 8 · B | 14.654 · 23 · B | 57.278 · 25 · A |
| Típico 45 | 6.166 · 12 · B | 32.880 · 24 · A | 143.416 · 54 · S |
| Típico 180 | 16.774 · 23 · B | 127.130 · 54 · S | 536.354 · 54 · S |

**Muros:** antes de S, la mayor espera sin estrenar pieza es de 1,8 días jugando 15 minutos y 0,8
jugando 45. Después se alarga: el último grado del turbo grande cuesta unos 10 días al que juega
15 minutos. **Salto flojo:** el intensivo termina todo el día 30; es el primero que se irá.

**Con 36 huecos** (nueve de relleno, tres por clase): llegar a B, A y S tarda lo mismo si la
aerodinámica no cambia los CV/t. La colección gratis pasa a 78 / 39 / 12 días y todo en grado 3
a 245 / 122 / 38; el coste total sube de 276.000 a 357.000. Ampliar alarga el juego sin frenar a
los nuevos. Hay que repetir el cálculo con los huecos definitivos.

**Sensibilidad** (45 min, gratis): quedar siempre último lleva a S el día 31, ganar siempre el 20;
con 6 minutos por carrera, el 32.

## Catálogo en Robux

Referencias **[D]** de `mercado.md`: pases de 75 a 599 R$, dinero doble a 399 y temporada a 399 o
599. Los precios elegidos son **[S]**. Todos los identificadores están pendientes (`0`).

| Producto | Tipo | R$ | Para quién y cuándo apetece | Por qué no rompe las carreras |
|---|---|---|---|---|
| **Kit de Arranque**: 2.500 pernos, pintura Barro y cobre, claxon | Pase | 49 | Nuevo, tras su tercera carrera. Primera compra | Equivale a 1 o 2 días de juego habitual |
| **Pernos × 2** | Pase | 399 | Habitual que ya eligió su próxima pieza | Solo suma +100 % al premio de carrera; no a retos ni Cordada |
| Estudio de Pintura: color libre, capas de vinilo, texturas | Pase | 149 | Creativo, al pintar por primera vez | Estética. Los colores básicos son gratis |
| Taller Grande: 10 plazas de montaje más y decoración | Pase | 199 | Coleccionista con las plazas llenas | Comodidad; las plazas 5–10 también se compran con pernos |
| Caja de pernos: 2.500 / 5.000 / 10.000 | Producto | 59 / 109 / 199 | Le falta poco para una pieza | Tope conjunto de 10.000 cada 7 días |
| **Fiebre de pernos**: +50 % a todo el servidor, 15 min | Producto | 79 | Grupo de amigos o servidor lleno | Beneficia también a quien no paga. No se apila: añade tiempo |
| **Temporada**, 6 semanas | Producto por temporada | 299 | Quien ya lleva varios niveles gratis | Solo estética; ni pernos ni piezas |
| Vinilo, claxon / luces, humo / diseño de llanta o alerón / diseño de carrocería | Pases o productos | 50 / 100 / 150 / 300 | Presumir en salida y foto de cima | Rotulado «solo aspecto»; no cambia el túnel |
| Servidor privado | Mensual | 100 | Amigos y clubes | Mismos premios y topes |

- **Temporada:** 40 niveles, tres carreras completas por nivel. Son 120 carreras y quien juega 15
  minutos hace unas 157. Los niveles ya ganados se desbloquean al comprar. No se venden niveles. Lo
  no conseguido vuelve al catálogo dos temporadas después, y se dice desde el principio.
- **Suscripción: no al lanzar.** Roblox paga al creador el 70 % el primer mes y el 100 % después
  [**[D]**](https://create.roblox.com/docs/production/monetization/subscriptions), pero obliga a
  dar algo nuevo cada mes. Propuesta posterior: club estético de unos 199 R$, cuando haya dos
  temporadas entregadas a tiempo.
- **Cómo vender sin pasarse:** botón de tienda siempre visible; en la ficha de cada pieza, «te
  faltan 700 pernos: unas 5 carreras», con la opción de comprar en segundo plano. Una sugerencia por
  sesión como máximo, nunca tras perder ni a mitad de carrera. Sin cuentas atrás falsas, precios
  tachados ni sorteos. Se avisa si el jugador ya puede pagarlo con pernos.
- **Tope:** se comprueba antes de abrir la compra. Un recibo ya cobrado se entrega siempre.

**Después:** la nieve se monetiza con estética y temporada de invierno, y sus neumáticos se compran
con pernos; Puertas, con adornos de ruta; el editor, con decorados y más plazas de guardado, nunca
cobrando por correr rutas.

### Cuánto acelera quien paga y qué ve su rival

Hasta S, con 45 minutos: el típico va **1,8 veces** más rápido y el máximo teórico **3,4 veces**
(día 7 en vez de 24). El máximo llega a B el primer día y a A el segundo, pero allí corre contra
coches de A.

Su rival ve lo mismo en todos: categoría, CV/t y montaje. No ve etiquetas de «pagó». La ventaja
máxima dentro de una categoría es la del diseño: 6 %, unos 5 s, menor que los 11 s de conducir bien.

**Hueco detectado:** neumáticos, diferencial, suspensión y aerodinámica mejoran el coche sin subir
CV/t. Quien pague podría correr en C, entre novatos, con todo eso en grado 3. Propuesta **[P]**:
grado máximo **C 1, B 2, A y S 3**; las piezas superiores siguen montadas y rinden como el tope.
**Sin esta regla no recomiendo vender pernos.**

## Previsión mensual

`usuarios diarios × 30 × % que compra al día × gasto por comprador y día × 0,70 × 0,0038 USD`

| | Bajo | Medio | Alto | Origen |
|---|---|---|---|---|
| Usuarios diarios | 300 | 3.000 | 30.000 | **[S]** |
| Jugadores simultáneos de media | 4 | 42 | 417 | **[E]** con 20 min por usuario y día |
| Compran cada día | 0,3 % | 0,8 % | 1,5 % | **[S]**; Newzoo da [1,25 % para todo Roblox](https://gamedevreports.substack.com/p/newzoo-roblox-as-a-platform-in-2025) **[D]** |
| Gasto por comprador y día | 60 R$ | 120 R$ | 190 R$ | **[S]**; incluye que el [precio regional](https://create.roblox.com/docs/production/monetization/managed-pricing) puede bajar al 30 % |
| Bruto | 1.620 R$ | 86.400 R$ | 2.565.000 R$ | **[E]** |
| Parte del creador, 70 % | 1.134 R$ | 60.480 R$ | 1.795.500 R$ | [Docs](https://create.roblox.com/docs/get-started/monetization) **[D]** |
| **USD al mes** | **4** | **230** | **6.823** | 0,0038 por Robux **[D]** |

- Antes de impuestos, anuncios y devoluciones; sin Creator Rewards ni la tarifa de 0,0054.
- **Lo más frágil son los usuarios diarios:** van de 300 a 30.000 y nadie puede conocerlos hoy. FULL
  METAL, lo más parecido, tiene 39 simultáneos: es el caso medio, no el bajo.
- DevEx exige 30.000 R$ ganados (114 USD). En el caso bajo se tardaría más de dos años en cobrar.

## Presupuesto: 150–200 € en total

Los modelos se hacen en Blender y el código lo escriben los agentes: 0 €. Reparto propuesto **[S]**:

| Etapa | Condición para gastar | Uso | Máximo | Acumulado |
|---|---|---|---|---|
| 0. Prototipo | — | Nada: pruebas con conocidos y ajenos | 0 € | 0 € |
| 1. Publicación | El prototipo supera su umbral en `diseno.md` | 1.000 R$ reembolsables para abrir a menores de 16; unos 13–15 € [según precios de agosto](https://vandal.elespanol.com/en/roblox/roblox-buy-robux-and-get-premium-prices-deals-and-benefits.html). Confirmar | 15 € | 15 € |
| 2. Anuncio de prueba | Tienda y guardado probados | Comparar 2 o 3 miniaturas y medir el rebote | 35 € | 50 € |
| 3. Lanzamiento | Rebote y días 2–7 aceptables en la etapa 2 | Anuncio en fin de semana, con la mejor miniatura | 70 € | 120 € |
| 4. Primera temporada | La gente vuelve sin anuncios | Segundo empujón o sonido con licencia | 30 € | 150 € |
| Reserva | Imprevisto real | No es para «probar suerte» con más anuncios | 50 € | 200 € |

Una guía de terceros sitúa el [mínimo de campaña en 5 USD](https://earnaldo.com/blog/should-you-run-ads-on-roblox-game);
confirmarlo antes. **Los anuncios compran información, no beneficio:** en el caso medio cada
usuario deja unos 0,0026 USD netos por día jugado **[E]**, y las visitas pagadas no cuentan para las
señales de recomendación. Si la etapa 2 falla, se corrige el juego y no se gasta el resto.

## Qué medir para saber que un precio está mal

Compras y pernos se registran por producto, categoría y día de vida. Umbrales iniciales **[S]**:

| Señal | Diagnóstico | Prueba |
|---|---|---|
| Kit: lo abre mucha gente y compra menos del 3 % | Caro o no se entiende | Primero cambiar contenido o texto; luego 25 frente a 49 |
| Kit: compra más del 10 % | Quizá barato | 79 frente a 49; manda el Robux por visitante, no la conversión |
| Pernos × 2: se compra, pero los días 8–28 caen frente a jugadores parecidos | Acelera demasiado | Bajar a × 1,5 para compradores nuevos |
| Más del 25 % de ventas son cajas de pernos | La progresión se siente como muro | Abaratar la pieza anterior al pico de ventas |
| Pieza con mucho uso en túnel o caja negra y pocas compras con pernos | Pieza cara | Bajarla un 20–25 % |
| Pernos guardados por encima de 10 días de ingresos | Falta en qué gastar | Más estética |
| Con igual destreza, el pagador gana más del 55 % en su categoría | Ventaja de pago | Revisar grados antes de vender más |
| Abandono concentrado antes de A o S | Turbo caro | Bajar su precio, nunca vender un atajo |

**Cómo probar:** un cambio cada vez, 14 días o más, y decidir por Robux por visitante **y** regreso a
7 días. Precios en pernos, contenido y textos: dos grupos al azar fijos. Precios en Robux: periodos
consecutivos y cambio anunciado, para que dos amigos no vean precios distintos. Con pocos compradores no se distingue el azar: hacen falta
unas 100 compras por grupo **[S]**. La herramienta de precios de Roblox pide en general
[60.000 transacciones en 30 días](https://create.roblox.com/docs/production/monetization/price-optimization)
**[D]**: al principio no servirá.

## Pendiente

- Productos sin crear, todos con identificador `0`: Kit de Arranque, Pernos × 2, Estudio de Pintura,
  Taller Grande, tres cajas de pernos, Fiebre, Temporada 1, artículos estéticos y servidor privado.
- Repetir la simulación con los huecos aerodinámicos definitivos y con minutos reales por carrera.
- Limitaciones: la simulación usa grado 1 para calcular CV/t y no simula abandono, conducción,
  Cordada ni gasto estético.
