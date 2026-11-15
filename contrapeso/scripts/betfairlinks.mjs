// Prueba a mano los enlaces de Betfair.es: `npm run betfairlinks` (usa la configuración del .env).
import { loadConfig } from '../server/config.mjs';
import { createBetfairLinks } from '../server/betfairlinks.mjs';

const cfg = loadConfig();
const t = Date.now();
const { events, errors } = await createBetfairLinks(cfg.betfairLinks).fetchEvents();
const secs = ((Date.now() - t) / 1000).toFixed(1);

for (const e of errors) console.warn(`aviso: ${e}`);
console.log(`Betfair.es: ${events.length} partidos con enlace en ${secs} s (${cfg.betfairLinks.leagues.join(', ')})`);
for (const e of events.slice(0, 20)) {
  const when = new Date(e.start).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' });
  const lay = e.book
    ? Object.entries(e.book.m).map(([mk, o]) => `${mk} ${Object.entries(o).map(([k, p]) => `${k} ${p.lay} (${p.size} €)`).join(', ')}`).join(' · ')
    : 'sin cuotas';
  console.log(`  ${when}  ${e.league.padEnd(16)} ${e.home} - ${e.away}  en contra: ${lay}`);
}
if (events.length > 20) console.log(`  … y ${events.length - 20} más`);
process.exitCode = events.length || !errors.length ? 0 : 1;
