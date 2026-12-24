# Referencia común del estudio Roblox

Todos los agentes `roblox-*` leen este archivo antes de trabajar.

## Dónde va cada cosa

Todo lo del juego vive en `roblox/`. No tocar `web/` ni `editor/`: son otros proyectos.

| Ruta | Contenido | Dueño |
|---|---|---|
| `roblox/docs/mercado.md` | Competencia, hueco y apuesta | roblox-mercado |
| `roblox/docs/diseno.md` | Diseño del juego y alcance de cada fase | roblox-disenador |
| `roblox/docs/economia.md` | Monedas, precios, productos | roblox-economista |
| `roblox/docs/arte.md` | Estilo visual, mapa, lista de recursos | roblox-arte |
| `roblox/docs/lanzamiento.md` | Publicación, métricas, calendario | roblox-lanzamiento |
| `roblox/default.project.json` | Proyecto Rojo | roblox-programador |
| `roblox/src/server` → ServerScriptService | Lógica con autoridad | roblox-programador |
| `roblox/src/shared` → ReplicatedStorage | Tipos, configuración, utilidades puras | roblox-programador |
| `roblox/src/client` → StarterPlayerScripts | Entrada, cámara, efectos | roblox-programador |
| `roblox/src/client/ui` | Interfaz | roblox-ui |
| `roblox/src/server/mapa` | Construcción del mapa por código | roblox-arte |

Los números de equilibrio (precios, probabilidades, tiempos) van en módulos de
`roblox/src/shared/config`, nunca repartidos por el código. `economia.md` explica el
porqué; el módulo es el valor que manda en el juego.

## Validación

Desde `roblox/`:

- `rojo build -o /tmp/juego.rbxl` — la estructura es correcta
- `stylua --check src` — formato
- `selene src` — errores habituales (`std = "roblox"` en `selene.toml`)

Si faltan: `cargo install rojo stylua selene --locked` (unos 10 minutos compilando los tres).
Probado el 2026-12-24 en la nube: Rojo 7.8.1 y StyLua 2.7.0 funcionan. selene 0.33.0 se
instala, pero su librería `roblox` se descarga de Roblox y esa red estaba bloqueada.

Un build correcto **no** demuestra que el juego funcione: Rojo no ejecuta ni compila Luau.
Aquí no hay Roblox Studio. Lo que necesite ejecutarse en Studio se entrega como lista de
pruebas manuales y se dice claramente que está sin probar.

## Datos de Roblox (consultados el 2026-12-24)

Obtenidos de resúmenes de búsqueda, no leyendo las páginas completas. Roblox los cambia a
menudo: antes de una decisión que dependa de uno, volver a comprobarlo en la fuente.

**Descubrimiento** ([docs](https://create.roblox.com/docs/discovery))
- Señales más importantes: play-through rate (juegan tras ver la miniatura), rebote en la
  primera partida (negativa; tramos <60 s y 61–180 s), días de juego por usuario y tiempo
  de juego por usuario (cuenta un máximo de 60 min por usuario, juego y día).
- Secundarias: días de juego con amigos, sesiones cualificadas, días con gasto, Robux por usuario.
- Tramos: día 1, días 2–7 y días 8–28. Solo cuentan usuarios llegados orgánicamente desde
  "Recommended for You". Son medias por usuario, no totales.
- Hace falta miniatura propia para recibir impresiones en Home.

**Publicar para menores de 16 (Kids / Select)** ([docs](https://create.roblox.com/docs/production/publishing/kids-and-select))
- Cuenta con edad verificada y en regla, verificación en dos pasos y clasificación de madurez.
- Suscripción Plus/Premium **o** 1.000 Robux reembolsables por juego.
- Evaluación: empieza solo para mayores de 16 verificados y necesita 100 partidas únicas de
  usuarios muy activos y verificados en 60 días. Este umbral ya ha cambiado varias veces.
- Consecuencia: el lanzamiento debe gustar también a mayores de 16, o no se abre al resto.

**Ingresos**
- [DevEx](https://en.help.roblox.com/hc/en-us/articles/13061189551124-Developer-Exchange-Help-and-Information-Page):
  0,0038 USD por Robux ganado. 0,0054 USD para gasto elegible de mayores de 18 de EE. UU.
  Mínimo 30.000 Robux ganados (114 USD), 13 años o más, y formulario fiscal W-8/W-9.
- Roblox retiene una comisión sobre las ventas dentro del juego (históricamente el 30 %;
  confirmar). Calcular siempre sobre el neto.
- [Creator Rewards](https://create.roblox.com/docs/creator-rewards): 5 Robux por usuario con
  gasto reciente que juega 10+ min, si es una de sus 3 primeras experiencias del día.
  Retención de 60 días.

**Objetos aleatorios de pago** ([docs](https://create.roblox.com/docs/production/monetization/paid-random-items))
- Mostrar todas las probabilidades en porcentaje, sumando exactamente 100 %, antes de pagar.
  También si se paga con moneda del juego comprable con Robux. Si hay potenciadores de
  suerte, mostrar la probabilidad real actualizada.
- Comprobar `PolicyService:GetPolicyInfoForPlayerAsync()`: con `ArePaidRandomItemsRestricted`
  el jugador no puede usarlos. `IsPaidItemTradingAllowed` regula el intercambio.

**DataStore** ([docs](https://create.roblox.com/docs/cloud-services/data-stores/error-codes-and-limits))
- Por servidor y minuto: 60 + jugadores × 40 lecturas, y lo mismo de escrituras estándar.

## Líneas rojas

El público incluye niños, y un baneo deja los ingresos a cero.

- Nada de copiar personajes, marcas, mapas o código de otros juegos.
- Nada de comprar visitas, bots, likes a cambio de recompensas, ni reseñas falsas.
- Nada de precios engañosos, cuentas atrás falsas, botones de compra trampa o presión emocional.
- Probabilidades siempre visibles y reales.
- El juego gratuito debe ser divertido. Pagar da comodidad, estética o velocidad moderada.
- Nunca prometer ingresos. Toda previsión lleva supuestos y escenarios bajo/medio/alto.

## Herramientas probadas en la nube (2026-12-24)

- `cargo install lune --locked`: ejecuta Luau fuera de Roblox. Sirve para probar los módulos
  puros de `shared`; no tiene las API de Roblox.
- `pip install bpy` (Python 3.13, 428 MB): Blender 5.3.1 sin interfaz. Modela, exporta FBX/GLB
  y renderiza con Cycles en CPU.
