import { limitHistory } from './history.js';
export function splitMessage(text, max = 3900) {
  const result = [];
  let rest = text;
  while (rest.length > max) {
    let end = rest.lastIndexOf('\n', max - 1) + 1;
    if (end < max / 2) end = max;
    // Do not cut a UTF-16 surrogate pair.
    const code = rest.charCodeAt(end - 1);
    if (code >= 0xd800 && code <= 0xdbff) end--;
    result.push(rest.slice(0, end));
    rest = rest.slice(end);
  }
  if (rest) result.push(rest);
  return result;
}
function friendly(error) {
  if (error.status === 401 || error.status === 403) return 'Akses API 9Router ditolak. Cek API key dan izin model di server.';
  if (error.status === 429) return 'Kuota atau rate limit AI sedang tercapai. Coba lagi nanti.';
  if (error.status === 404) return 'Endpoint atau model tidak ditemukan. Cek konfigurasi 9Router.';
  if (error.status === 'timeout') return 'AI terlalu lama merespons. Coba kirim ulang pesanmu.';
  return 'AI sedang tidak bisa merespons. Coba lagi nanti.';
}
export function createHandler(cfg, tg, ai, history, log = console) {
  return async function handle(update) {
    const msg = update?.message;
    if (!msg || msg.chat?.type !== 'private' || !msg.from || msg.from.is_bot) return;
    const id = String(msg.from.id);
    const chat = msg.chat.id;
    if (!cfg.users.has(id)) {
      log.warn(`[access] Ditolak: Telegram user ID ${id}`);
      // No upstream calls, no replies to unknown users (avoid spam amplification).
      return;
    }
    const text = msg.text?.trim();
    if (!text) { await tg.send(chat, 'Saat ini aku hanya menerima pesan teks.'); return; }
    if (text === '/start') { await tg.send(chat, 'Hai! Langsung kirim pesan apa saja untuk mulai ngobrol.'); return; }
    const typing = () => tg.typing(chat).catch(() => {});
    void typing();
    const timer = setInterval(typing, 4000);
    try {
      const previous = await history.load(id);
      const recent = limitHistory(previous, cfg.turns, Math.max(0, cfg.maxChars - text.length));
      const user = { role: 'user', content: text };
      const answer = await ai.chat([{ role: 'system', content: cfg.prompt }, ...recent, user]);
      for (const part of splitMessage(answer)) await tg.send(chat, part);
      try { await history.save(id, [...recent, user, { role: 'assistant', content: answer }]); }
      catch { log.error('[history] Gagal menyimpan riwayat.'); }
    } catch (e) {
      log.error(`[chat] ${e.status !== undefined ? String(e.status) : 'internal error'}`);
      await tg.send(chat, friendly(e));
    } finally { clearInterval(timer); }
  };
}
