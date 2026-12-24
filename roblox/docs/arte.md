# Arte: motor de museo

Fecha: 2026-12-24. Alcance: estilo y motor del prototipo. Coche, taller y montaña, pendientes.
Nada de esto se ha visto aún en Roblox Studio: las imágenes son renders de Blender.

## La idea

Un **motor seccionado de museo**: fundición color crema, abierto por un lado para ver moverse
los pistones, con las caras del corte pintadas de naranja. Los tornillos son grandes,
hexagonales y del mismo naranja.

Regla que ordena todo: **naranja = por aquí se abre**. Solo lo llevan cortes, tornillos y
abrazaderas. Es lo que debe reconocerse en una miniatura: crema, naranja y cuatro pistones.

## Paleta

| Uso | Color | Dónde |
|---|---|---|
| Crema | `#E9DCC0` | Bloque y cárter. Masa principal |
| Naranja | `#F2541B` | Cortes y tornillos. Nunca en grandes superficies |
| Aluminio, acero, acero oscuro | `#C6CDD1` `#A9B4BB` `#717D86` | Piezas de serie y mecanismos |
| Grafito, goma | `#343B43` `#22262A` | Filtro, ventilador, correa, manguitos |
| Hierro, cobre | `#8A5A48` `#D08A50` | Escape de serie; junta, muelles y bornes |
| **Azul: variante A** | `#1C8FD6` | Zonas propias de la pieza A |
| **Amarillo: variante B** | `#F7B818` | Zonas propias de la pieza B |
| Fondo | `#2A333D` a `#3A4753` | Azul noche: hace saltar el crema |

Azul y amarillo se distinguen también con los daltonismos más comunes. El color nunca va solo.

## Formas y materiales

- Proporciones reales y detalle engordado: tornillos, bujías y engranajes, más grandes que en un
  motor de verdad. Biseles anchos de una sola faceta.
- Cada variante cambia de **silueta**:

| Hueco | Serie | A | B |
|---|---|---|---|
| Cigüeñal | Contrapeso en media luna | Hachas anchas, codo largo | Discos pequeños, codo corto |
| Pistones | Planos | Cúpula, falda corta | Cuenco, falda larga |
| Culata | Bloque liso | Puentes altos y aletas | Estrecha, cuellos sueltos |
| Levas | Lóbulo medio | Lóbulo bajo, polea maciza | Lóbulo picudo, polea con radios |
| Volante motor | Disco | Aro con radios | Rueda gruesa |
| Admisión | Tubo con aros | Cuatro arcos altos | Cajón pegado |
| Filtro | Caja | Cono plisado | Chimenea con sombrerete |
| Bujías | Aislador medio | Corta, con aletas | Larga y fina |
| Escape | Colector macizo | Cuatro tubos y megáfono | Tubos finos y barril |
| Radiador | Mediano | Ancho, dos ventiladores | Pequeño |

- Un único material por malla y **color por vértice**, sin texturas grandes.
- Mejora opcional: `SurfaceAppearance` con `paleta_metal.png` y `paleta_rugosidad.png` (64 × 64,
  compartidas) para que el metal refleje. Probar primero en una pieza: puede no combinar bien
  con el color por vértice.

**No se hace:** óxido o suciedad pintados, logotipos o marcas reales, cromados en todo, neones,
transparencias para enseñar el interior, ni color de variante en la pieza de serie.

## Iluminación del motor

Una luz cálida arriba a la izquierda, un relleno frío a la derecha y un contraluz cálido detrás.
Fondo oscuro y liso. En móvil, solo la principal con sombra. Vista inicial: lado cortado, 24° hacia
el volante y 20° de altura.

## Presupuesto

| Conjunto | Triángulos |
|---|---|
| Motor montado: serie / todo A / todo B | 22.906 / 24.978 / 24.038 |
| Malla más pesada (bloque) | 3.028 |
| Versión de carrera, una malla | 1.384 |
| 39 mallas distintas, todas juntas | 47.316 |

Montado son 32 piezas: pistones, bielas, bujías y válvulas repiten malla. Todo con `Anchored`;
`CanCollide` y `CastShadow` desactivados, salvo sombra en bloque, culata y radiador. Para tocar una
pieza, mejor una zona invisible más grande que la propia malla.

## Archivos y regeneración

| Ruta | Qué es |
|---|---|
| `roblox/arte/motor.py` | Genera todo. `python motor.py comprobar` busca además cruces entre piezas |
| `roblox/arte/render.py` | Imágenes de revisión |
| `roblox/arte/export/motor.fbx` | Las 39 mallas |
| `roblox/arte/export/motor.json` | Medidas, montaje, despiece y datos de animación |

Las medidas están al principio de `motor.py`. Los nombres (`motor_culata_a`) son estables: cambiar la
forma no obliga a tocar código. Los codos A y B del cigüeñal están exagerados para que se vean; no
son los factores de cilindrada del diseño.

## Importar en Studio

1. *Import 3D* y elegir `motor.fbx`. *Scale Unit*: **Stud**. Activar *Anchored*.
2. Comprobar que `motor_bloque` mide **4,68 × 2,60 × 2,32**. Si sale 100 veces mayor o menor, la
   unidad está mal elegida: repetir, no escalar a mano.
3. Si las piezas salen blancas, usar `paleta_color.png` como `TextureID`: las UV ya apuntan a ella.
4. Las variantes llegan superpuestas en su sitio. El código muestra una por hueco y coloca las
   repetidas con `motor.json`: `base * CFrame.new(posicion) * CFrame.Angles(math.rad(giro_x), 0, 0)
   * CFrame.new(centro_malla)`.

Escala: 1 stud = 10 cm, casi tres veces el tamaño real, para ver bien piezas pequeñas. Dentro del coche,
`Model:ScaleTo(0.36)`.

## Recursos

| Recurso | Origen | Licencia | Estado |
|---|---|---|---|
| Motor: 39 mallas y 3 paletas | Hecho por código en este repositorio | Propia | Listo, sin subir a Roblox |
| Sonidos de motor, encaje y petardeo | Por decidir | Por comprobar | Pendiente |
| Coche, taller, montaña, icono | Por hacer | Propia | Pendiente |
