// Avisos por Telegram: un bot al que cada usuario se une con un enlace de un solo uso.
// Tras cada descarga de cuotas, el servidor manda a cada uno las cuotas nuevas que
// cumplen sus avisos (sin repetir). Sin dependencias: API HTTP de Telegram.
//
// Variables: TELEGRAM_BOT_TOKEN (de @BotFather) y, opcional, TELEGRAM_BOT_NAME.

import { randomBytes } from 'node:crypto';
import {
  pickAlerts, alertLine, cleanAlerts, pruneSent,
} from '../js/alerts.js';
import { canUse, effectivePlan } from '../js/plans.js';
import { MAIN_BOOKIES } from '../js/data.js';

export function createTelegram({
  token, botName = '', fetchImpl = fetch, base = 'https://api.telegram.org',
}) {
  let name = String(botName || '').replace(/^@/, '');
  async function call(method, body) {
    const res = await fetchImpl(`${base}/bot${token}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!data.ok) {
      const err = new Error(`Telegram ${method}: ${data.description || res.status}`);
      err.code = data.error_code || res.status;
      throw err;
    }
    return data.result;
  }
  return {
    configured: !!token,
    async username() {
      if (!name && token) name = (await call('getMe')).username || '';
      return name;
    },
    send(chatId, text, buttons = []) {
      return call('sendMessage', {
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
        ...(buttons.length ? { reply_markup: { inline_keyboard: buttons.map((b) => [b]) } } : {}),
      });
    },
    updates(offset, timeout = 25) {
      return call('getUpdates', { offset, timeout, allowed_updates: ['message'] });
    },
  };
}

/**
 * Lógica de los avisos sobre la base de datos: enlazar, desenlazar y enviar.
 * db.data.telegramCodes = { CODIGO: { userId, expires } }
 * user.telegram = { chatId, linkedAt, sent: { idAviso: momento } }
 */
export function createAlertService({
  db, cfg, tg, log = () => {}, now = () => Date.now(),
}) {
  db.data.telegramCodes ||= {};
  const appUrl = cfg.siteUrl;
  const button = () => (/^https:\/\//.test(appUrl) ? [{ text: 'Abrir el oddsmatcher', url: `${appUrl}/#oddsmatcher` }] : []);

  async function linkUrl(user) {
    const code = randomBytes(6).toString('hex');
    const t = now();
    for (const [c, v] of Object.entries(db.data.telegramCodes)) if (v.expires < t || v.userId === user.id) delete db.data.telegramCodes[c];
    db.data.telegramCodes[code] = { userId: user.id, expires: t + 15 * 60000 };
    db.save();
    const bot = await tg.username();
    return { url: `https://t.me/${bot}?start=${code}`, bot, code };
  }

  function unlink(user) {
    delete user.telegram;
    db.save();
  }

  /** Atiende un mensaje que llega al bot: /start CODIGO enlaza, /stop desenlaza. */
  async function handle(message) {
    const chatId = message?.chat?.id;
    const text = String(message?.text || '').trim();
    if (!chatId) return;
    const start = /^\/start(?:@\w+)?\s+([a-f0-9]{12})$/i.exec(text);
    if (start) {
      const code = start[1].toLowerCase();
      const entry = db.data.telegramCodes[code];
      const user = entry && entry.expires > now() && db.data.users.find((u) => u.id === entry.userId);
      if (!user) { await tg.send(chatId, 'Este enlace ha caducado. Vuelve a pulsar «Conectar Telegram» en Ajustes → Avisos.'); return; }
      delete db.data.telegramCodes[code];
      user.telegram = { chatId, linkedAt: new Date(now()).toISOString(), sent: {} };
      db.save();
      log(`[telegram] enlazado ${user.email}`);
      await tg.send(chatId, 'Listo: te avisaré aquí de las cuotas que cumplan tus avisos (Ajustes → Avisos). Para dejar de recibirlos escribe /stop.');
      return;
    }
    if (/^\/stop/i.test(text)) {
      const user = db.data.users.find((u) => u.telegram?.chatId === chatId);
      if (user) unlink(user);
      await tg.send(chatId, 'Avisos desactivados. Puedes volver a conectarte desde Ajustes → Avisos.');
      return;
    }
    await tg.send(chatId, 'Para recibir avisos, conecta tu cuenta desde Contrapeso: Ajustes → Avisos → Conectar Telegram.');
  }

  /** Bucle de lectura de mensajes del bot (long polling): no necesita una dirección pública. */
  function poll({ isClosed = () => false } = {}) {
    let offset = 0;
    (async () => {
      while (!isClosed()) {
        try {
          const ups = await tg.updates(offset, 25);
          for (const u of ups || []) {
            offset = Math.max(offset, u.update_id + 1);
            await handle(u.message).catch((e) => log(`[telegram] ${e.message}`));
          }
        } catch (e) {
          log(`[telegram] ${e.message}`);
          if (e.code === 401 || e.code === 404) return; // token mal: no insistir
          await new Promise((ok) => { setTimeout(ok, 15000).unref?.(); });
        }
      }
    })();
  }

  /** Tras descargar cuotas: manda a cada usuario enlazado lo nuevo que cumple sus avisos. */
  async function sendAll(events) {
    let sentTotal = 0;
    const t = now();
    for (const user of db.data.users) {
      if (!user.telegram?.chatId || !canUse(effectivePlan(user), 'odds.alerts')) continue;
      const settings = db.data.userData?.[user.id]?.settings || {};
      const prefs = cleanAlerts(settings.alerts, settings.alertRating);
      if (!prefs.on || !prefs.telegram) continue;
      const sentMap = pruneSent(user.telegram.sent, t);
      const commissions = Object.fromEntries(Object.entries(settings.commissions || {}).map(([k, v]) => [k, Number(String(v).replace(',', '.')) || 0]));
      const rows = pickAlerts(events, {
        prefs,
        myBookies: Array.isArray(settings.myBookies) && settings.myBookies.length ? settings.myBookies : MAIN_BOOKIES,
        commissions,
        defaultCommission: Number(String(settings.defaultCommission ?? 2).replace(',', '.')) || 2,
        sent: new Set(Object.keys(sentMap)),
        now: t,
        max: 5,
      });
      user.telegram.sent = sentMap;
      if (!rows.length) continue;
      const text = [
        `${rows.length === 1 ? 'Cuota nueva' : `${rows.length} cuotas nuevas`} para ti:`, '',
        ...rows.map((r) => `• ${alertLine(r)}`), '',
        'Comprueba la cuota en la casa y en Betfair antes de apostar.',
      ].join('\n');
      try {
        await tg.send(user.telegram.chatId, text, button());
        rows.forEach((r) => { user.telegram.sent[r.alertId] = t; });
        sentTotal += rows.length;
      } catch (e) {
        log(`[telegram] ${user.email}: ${e.message}`);
        if (e.code === 403) delete user.telegram; // el usuario ha bloqueado el bot
      }
    }
    db.save();
    return sentTotal;
  }

  async function test(user) {
    if (!user.telegram?.chatId) throw new Error('Tu cuenta no está conectada a Telegram.');
    await tg.send(user.telegram.chatId, 'Prueba de Contrapeso: así te llegarán los avisos de cuotas.', button());
  }

  return {
    linkUrl, unlink, handle, poll, sendAll, test,
  };
}
