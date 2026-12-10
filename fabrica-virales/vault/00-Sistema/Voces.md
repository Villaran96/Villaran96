# Voces

Cada nicho tiene UNA voz fija. La identidad de la voz es el archivo `voces/<nombre>/ref.wav` + `config.json`: no se cambian nunca.

## Narrador ES (la que se usa ahora en Misterio)
- Hombre adulto, **castellano de España** (pronuncia la "z": "silencio", "voz"), voz clara, sin cambio de tono ni efectos que la ensucien.
- Motor: Chatterbox Multilingual (MIT). Por cada frase genera varias tomas y elige la que mejor se entiende y mejor entona.
- Comprobación de acento: detector de fonemas (wav2vec2). La voz antigua tenía seseo (0 "z"), la nueva no.
- Referencia: derivada, con el timbre modificado, de la voz Piper es_ES-sharvard (hablante M). Atribución: corpus Sharvard, University of Edinburgh, CC-BY 3.0.
- Carpeta: `voces/narrador_es/`.

## Narrador Misterio (antigua, descartada: sonaba argentina)
- Hombre adulto, grave, calmado y cercano. Tono de "te lo cuento en voz baja".
- Motor: Chatterbox Multilingual (open source, licencia MIT), clonando una referencia sintética propia (no es la voz de ninguna persona real).
- Ajustes: 2 semitonos más grave, ritmo 0,94, compresión y ecualización de locutor.
- Efectos por línea: `lejano` (voz que llama desde el bosque) y `demonio` (voz grave de la criatura).
- Carpeta: `voces/narrador_misterio/`.
