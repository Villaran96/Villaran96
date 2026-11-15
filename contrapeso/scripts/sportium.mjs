// Prueba a mano la lectura de Sportium: `npm run sportium` (usa la configuración del .env).
import { loadConfig } from '../server/config.mjs';
import { createSportium } from '../server/sportium.mjs';

const cfg = loadConfig();
const t = Date.now();
const { events, errors } = await createSportium(cfg.sportium).fetchEvents();
const secs = ((Date.now() - t) / 1000).toFixed(1);

for (const e of errors) console.warn(`aviso: ${e}`);
console.log(`Sportium: ${events.length} partidos en ${secs} s (${cfg.sportium.leagues.join(', ')})`);
for (const e of events.slice(0, 15)) {
  const o = e.books[0].m.h2h;
  const when = new Date(e.start).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' });
  const tot = Object.keys(e.books[0].m).find((k) => k.startsWith('tot:'));
  console.log(`  ${when}  ${e.league.padEnd(14)} ${e.home} - ${e.away}  ${o.home.back} / ${o.draw.back} / ${o.away.back}${tot ? `  · ${tot} más ${e.books[0].m[tot].over.back} / menos ${e.books[0].m[tot].under.back}` : ''}`);
}
if (events.length > 15) console.log(`  … y ${events.length - 15} más`);
process.exitCode = events.length || !errors.length ? 0 : 1;
