// Contrapeso para Betfair: en Betfair.es, lleva al partido del billete que manda Contrapeso
// (#contrapeso=… en la dirección), pulsa «en contra» en la selección y escribe el importe.
// No pulsa «Realizar apuesta»: eso lo hace siempre la persona.
//
// El billete solo vive en esta pestaña (sessionStorage, 20 minutos) y no se envía a ningún
// sitio. Si Betfair cambia su web, los selectores están juntos en SEL.
(() => {
  const KEY = 'contrapesoTicket';
  const TTL = 20 * 60 * 1000;
  const SEL = {
    runnerRow: 'tr.runner-line',
    runnerName: 'h3.runner-name',
    layButton: 'td.first-lay-cell button',
    backButton: 'td.last-back-cell button',
    stakeInput: 'input.betslip-size-input',
    priceInput: 'input.betslip-price-ladder__input',
    eventLink: 'a[href*="-apuestas-"]',
  };
  const DRAW = /^(empate|the draw|draw|x)$/i;
  const OVER = /^(más|mas|over)\b/i;
  const UNDER = /^(menos|under)\b/i;
  const YES = /^(sí|si|yes)$/i;
  const NO = /^no$/i;
  const lineOf = (mk) => String(mk || '').replace(/^tot:/, '');
  /** Nombre de la selección tal como lo enseña Betfair.es. */
  function pickLabel(t) {
    const mk = t.mk || 'h2h';
    if (mk === 'btts') return t.sel === 'yes' ? 'Sí' : 'No';
    if (mk.startsWith('tot:')) return `${t.sel === 'over' ? 'Más' : 'Menos'} ${lineOf(mk).replace('.', ',')} Goles`;
    return t.sel === 'draw' ? 'Empate' : t.sel === 'home' ? t.home : t.away;
  }

  /* ---------- billete ---------- */

  function decode(text) {
    try {
      const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
      return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    } catch { return null; }
  }
  const load = () => {
    try {
      const t = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      return t && Date.now() - t.at < TTL ? t : null;
    } catch { return null; }
  };
  const save = (t) => { try { sessionStorage.setItem(KEY, JSON.stringify(t)); } catch { /* sin almacenamiento */ } };
  const drop = () => { try { sessionStorage.removeItem(KEY); } catch { /* nada */ } };

  // Se lee lo antes posible y se quita de la dirección (la web de Betfair no lo necesita).
  const m = location.hash.match(/contrapeso=([A-Za-z0-9_-]+)/);
  if (m) {
    const t = decode(m[1]);
    if (t && t.v === 1) save({ ...t, at: Date.now() });
    history.replaceState(history.state, '', location.href.replace(/#.*$/, ''));
  }

  /* ---------- nombres de equipos ---------- */

  const STOP = new Set(['fc', 'cf', 'cd', 'ud', 'sd', 'sad', 'ac', 'sc', 'rc', 'rcd', 'ca', 'club', 'de', 'del', 'la', 'el', 'the', 'afc', 'cfc', 'calcio', 'vs', 'v', 'apuestas']);
  const tokens = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length > 1 && !STOP.has(w));
  /** Parte del nombre del equipo que aparece en el texto (0 a 1). */
  function teamIn(team, words) {
    const tt = tokens(team);
    if (!tt.length) return 0;
    const hit = tt.filter((a) => words.some((b) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)))));
    return hit.length / tt.length;
  }
  const madridTime = (iso) => {
    try { return new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)); } catch { return ''; }
  };

  /* ---------- aviso en pantalla ---------- */

  function notice(html, tone = 'ok') {
    let box = document.getElementById('contrapeso-notice');
    if (!box) {
      box = document.createElement('div');
      box.id = 'contrapeso-notice';
      box.setAttribute('role', 'status');
      Object.assign(box.style, {
        position: 'fixed', right: '16px', bottom: '16px', zIndex: 2147483647, maxWidth: '360px',
        font: '14px/1.45 system-ui, -apple-system, Segoe UI, sans-serif', color: '#1c1a16', background: '#fffdf8',
        border: '1px solid #d8cfbf', borderLeft: '5px solid #b0791f', borderRadius: '10px', padding: '12px 36px 12px 14px',
        boxShadow: '0 8px 28px rgba(0,0,0,.18)',
      });
      document.body.appendChild(box);
    }
    box.style.borderLeftColor = tone === 'warn' ? '#c0392b' : '#b0791f';
    box.innerHTML = `<b style="display:block;margin-bottom:4px">Contrapeso</b>${html}<button type="button" aria-label="Cerrar" style="position:absolute;top:6px;right:8px;border:0;background:none;font-size:18px;cursor:pointer;color:#6b6457">×</button>`;
    box.querySelector('button').onclick = () => box.remove();
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const eur = (x) => `${Number(x).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  const odd = (x) => Number(x).toLocaleString('es-ES', { maximumFractionDigits: 2 });

  /* ---------- en el mercado: marcar la selección y el importe ---------- */

  function setInput(input, value) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    for (const type of ['input', 'change', 'blur']) input.dispatchEvent(new Event(type, { bubbles: true }));
  }

  function pickRow(rows, t) {
    const named = rows.map((r) => ({ r, name: r.querySelector(SEL.runnerName)?.textContent.trim() || '' }));
    const mk = t.mk || 'h2h';
    if (mk === 'btts') return named.find((x) => (t.sel === 'yes' ? YES : NO).test(x.name));
    if (mk.startsWith('tot:')) {
      const line = lineOf(mk);
      return named.find((x) => (t.sel === 'over' ? OVER : UNDER).test(x.name) && x.name.replace(',', '.').includes(line));
    }
    if (t.sel === 'draw') return named.find((x) => DRAW.test(x.name));
    const team = t.sel === 'home' ? t.home : t.away;
    const best = named.filter((x) => !DRAW.test(x.name)).map((x) => ({ ...x, s: teamIn(team, tokens(x.name)) })).sort((a, b) => b.s - a.s)[0];
    if (best && best.s >= 0.5) return best;
    // En el mercado «Cuotas del partido» Betfair pone primero al local y luego al visitante.
    return named[t.sel === 'home' ? 0 : 1];
  }

  function onMarket(t, rows) {
    const names = rows.map((r) => r.querySelector(SEL.runnerName)?.textContent.trim() || '');
    const words = tokens(names.join(' '));
    const mk = t.mk || 'h2h';
    // En la página del mercado del billete no hay duda; si no, se comprueba que sea el partido.
    const sameMarket = !!t.marketId && location.pathname.includes(t.marketId);
    const isMatch = mk === 'h2h'
      ? sameMarket || (teamIn(t.home, words) >= 0.5 && teamIn(t.away, words) >= 0.5 && names.some((x) => DRAW.test(x)))
      : sameMarket;
    if (!isMatch) return false; // otro partido u otro mercado: no se toca nada
    const pick = pickRow(rows, t);
    if (!pick) return false;
    const button = pick.r.querySelector(t.side === 'back' ? SEL.backButton : SEL.layButton);
    if (!button) return false;
    button.click();
    drop();
    const sideText = t.side === 'back' ? 'a favor' : 'en contra';
    let waited = 0;
    const fill = setInterval(() => {
      waited += 250;
      const inputs = [...document.querySelectorAll(SEL.stakeInput)];
      if (!inputs.length && waited < 6000) return;
      clearInterval(fill);
      if (!inputs.length) {
        notice(`He marcado <b>${esc(pick.name)}</b> ${sideText}, pero no veo la hoja de apuestas. Escribe tú el importe${t.stake ? ` (<b>${eur(t.stake)}</b>)` : ''}.`, 'warn');
        return;
      }
      // La hoja puede tener otras apuestas: se usa la de esta selección (la última añadida).
      const bet = inputs.map((i) => ({ i, box: i.closest('[class*="betslip-bet"], li, tr, .bet') || i.parentElement })).reverse()
        .find((x) => (x.box?.textContent || '').includes(pick.name)) || { i: inputs[inputs.length - 1], box: null };
      if (t.stake) setInput(bet.i, t.stake.toFixed(2));
      const priceInput = (bet.box || document).querySelector(SEL.priceInput) || document.querySelector(SEL.priceInput);
      const now = priceInput ? Number(String(priceInput.value).replace(',', '.')) : null;
      const moved = t.odds && now && Math.abs(now - t.odds) > 1e-9;
      const what = `<b>${esc(pick.name)}</b> ${sideText}${t.stake ? ` · <b>${eur(t.stake)}</b>` : ''}${now ? ` a <b>${odd(now)}</b>` : ''}`;
      if (moved) {
        notice(`${what}.<br><span style="color:#c0392b">La cuota ha cambiado: calculaste con ${odd(t.odds)} y ahora está a ${odd(now)}. Vuelve a calcular el importe en Contrapeso antes de apostar.</span>`, 'warn');
      } else {
        notice(`${what}.<br>Revísalo y pulsa <b>«Realizar apuesta»</b>.${t.stake ? '' : ' Escribe el importe en la hoja de apuestas.'}`);
      }
    }, 250);
    return true;
  }

  /* ---------- en una lista de partidos: entrar en el bueno ---------- */

  function onList(t) {
    const hhmm = t.start ? madridTime(t.start) : '';
    let best = null;
    for (const a of document.querySelectorAll(SEL.eventLink)) {
      const href = a.getAttribute('href') || '';
      if (!/-apuestas-\d{7,}$/.test(href)) continue;
      let slug = href.split('/').pop();
      try { slug = decodeURIComponent(slug); } catch { /* tal cual */ }
      const words = tokens(`${slug} ${a.textContent}`);
      const h = teamIn(t.home, words);
      const w = teamIn(t.away, words);
      const s = h + w + (hhmm && a.textContent.includes(hhmm) ? 0.5 : 0);
      if (h >= 0.5 && w >= 0.5 && (!best || s > best.s)) best = { a, s };
    }
    if (!best) return false;
    save({ ...t, navigated: true });
    location.assign(best.a.href);
    return true;
  }

  /* ---------- bucle: la web de Betfair se pinta poco a poco ---------- */

  let ticks = 0;
  let warned = false;
  const timer = setInterval(() => {
    const t = load();
    if (!t) { clearInterval(timer); return; }
    if (!document.body) return;
    ticks += 1;
    const rows = [...document.querySelectorAll(SEL.runnerRow)];
    if (rows.length && onMarket(t, rows)) { clearInterval(timer); return; }
    if (onList(t)) { clearInterval(timer); return; }
    if (ticks === 30 && !warned) { // unos 15 s sin encontrarlo
      warned = true;
      notice((t.mk || 'h2h') === 'h2h' || t.marketId
        ? `No encuentro <b>${esc(t.home)} – ${esc(t.away)}</b> en esta página. Ábrelo tú y, al entrar, marcaré «${esc(pickLabel(t))}» en contra${t.stake ? ` con ${eur(t.stake)}` : ''}.`
        : `Abre el mercado de <b>«${esc(pickLabel(t))}»</b> y pulsa su cuota rosa «En contra»${t.stake ? `; el importe es <b>${eur(t.stake)}</b>` : ''}.`, 'warn');
    }
  }, 500);
})();
