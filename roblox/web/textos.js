// Qué se nota con cada pieza, en lenguaje de calle.
export const HUECOS = {
  ciguenal: ['Convierte el sube y baja de los pistones en giro.', { serie: 'Equilibrado.', largo: 'Más empuje a pocas vueltas. Se queda sin aire antes.', corto: 'Empuja menos, pero estira mucho más.' }],
  pistones: ['Reciben la explosión de la gasolina.', { serie: 'Equilibrados.', alta: 'Más fuerza, y también más calor.', baja: 'Más tranquilos: el motor se calienta menos.' }],
  culata: ['La tapa por donde el motor respira.', { serie: 'Equilibrada.', grande: 'Respira mejor arriba y responde peor abajo.', fina: 'Contesta antes al gas. Se ahoga a tope de vueltas.' }],
  levas: ['Deciden cuándo se abren las válvulas.', { serie: 'Equilibrado.', par: 'Trepa con ganas desde abajo.', alta: 'Perezoso abajo; se despierta a altas vueltas.' }],
  volante: ['El disco pesado que mantiene el motor girando.', { serie: 'Equilibrado.', ligero: 'Sube de vueltas enseguida. Patina más en el barro.', pesado: 'Guarda impulso y tracciona fino. Acelera más lento.' }],
  admision: ['Los tubos por donde entra el aire.', { serie: 'Equilibrada.', larga: 'Mejor salida de las curvas.', corta: 'Mejor a alta velocidad.' }],
  filtro: ['Limpia el aire que entra.', { serie: 'Cumple.', directo: 'Más aire, pero el barro lo atasca.', elevado: 'Respira por arriba: el barro no le afecta.' }],
  bujias: ['Las chispas que encienden el motor.', { serie: 'Cumplen.', frias: 'Aguantan el calor sin petardear.', calientes: 'Mejor respuesta abajo. Sufren si el motor se calienta.', rota: 'Rota' }],
  escape: ['Por donde sale el humo, y el sonido.', { serie: 'Discreto.', libre: 'Ruge y estira más.', par: 'Suena grave y empuja abajo.' }],
  radiador: ['Mantiene el motor frío.', { serie: 'Suficiente.', grande: 'Enfría mucho. Pesa y frena algo el aire.', compacto: 'Ligero, pero el motor se calienta más.' }],
  neumaticos: ['Lo único que toca el suelo.', { serie: 'Para todo.', tacos: 'Muerden el barro. Peores en roca.', blandos: 'Se pegan a la roca y a la tierra. Peores en barro.' }],
  final: ['Reparte entre trepar y correr.', { serie: 'Equilibrado.', corto: 'Trepa mejor.', largo: 'Corre más con menos vueltas.' }],
  suspension: ['Une las ruedas con el coche.', { serie: 'Equilibrada.', alta: 'Pasa por encima de los surcos. Se inclina en las curvas.', baja: 'Gira mejor. Roza en el barro.' }],
  diferencial: ['Reparte la fuerza entre las ruedas.', { serie: 'Abierto: gira fácil, patina antes.', autoblocante: 'Sale mejor del barro y gira algo peor.', bloqueado: 'Las ruedas empujan a la vez. Le cuesta girar.' }],
  aleron: ['Aprieta la trasera contra el suelo.', { serie: 'Bajo y sencillo.', alto: 'Mucha más carga, algo de peso.', sin: 'Ligero y rápido en recta. La trasera flota.' }],
  splitter: ['La pala bajo el morro.', { serie: 'Sencillo.', largo: 'Pega el morro al suelo. Roza en los surcos.', corta: 'Pasa mejor los surcos y enfría un poco más.' }],
  capo: ['Tapa el motor y guía el aire.', { serie: 'Normal.', salidas: 'Enfría y carga el morro, pero ensucia el aire del alerón.', liso: 'Corta mejor el aire. Enfría menos.' }],
  bajos: ['Lo que hay debajo del coche.', { serie: 'Sin cubrir.', planos: 'El aire pasa rápido por debajo y lo pega al suelo. Roza antes.', protector: 'Acero: le da igual rozar en los surcos. Pesa.' }],
};
export const ZONAS = {
  motor: ['ciguenal', 'pistones', 'culata', 'levas', 'volante', 'admision', 'filtro', 'bujias', 'escape', 'radiador'],
  chasis: ['neumaticos', 'suspension', 'diferencial', 'final'], aire: ['aleron', 'splitter', 'capo', 'bajos'],
};
export const CORTO = { ciguenal: 'Cigüeñal', pistones: 'Pistones', culata: 'Culata', levas: 'Levas', volante: 'Volante motor', admision: 'Admisión', filtro: 'Filtro', bujias: 'Bujías', escape: 'Escape', radiador: 'Radiador', neumaticos: 'Neumáticos', suspension: 'Suspensión', diferencial: 'Diferencial', final: 'Grupo final', aleron: 'Alerón', splitter: 'Splitter', capo: 'Capó', bajos: 'Bajos' };
export const SECTORES = ['Escalón', 'Barrizal', 'Cresta'];
