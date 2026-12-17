import { config } from './config.js';
import { telegramClient, routerClient } from './api.js';
import { historyStore } from './history.js';
import { createHandler } from './bot.js';
import { setTimeout as sleep } from 'node:timers/promises';
let running = true;
process.once('SIGINT', () => { running = false; });
process.once('SIGTERM', () => { running = false; });
async function main() {
  const cfg = config();
  const tg = telegramClient(cfg.token);
  const ai = routerClient(cfg.router);
  const history = historyStore(cfg.dataDir, cfg.turns, cfg.maxChars);
  const handle = createHandler(cfg, tg, ai, history);
  const me = await tg.getMe();
  const webhook = await tg.getWebhookInfo();
  if (webhook?.url) throw new Error('Webhook masih aktif. Hapus webhook lama sebelum menggunakan polling.');
  console.log(`@${me.username} online | model: ${cfg.router.model}`);
  if (!cfg.users.size) console.warn('Allowlist kosong. Kirim pesan ke bot dan lihat user ID pada log, lalu isi .env dan restart.');
  let offset = 0;
  let delay = 1000;
  while (running) {
    try {
      const updates = await tg.getUpdates(offset);
      delay = 1000;
      for (const update of updates) {
        if (!running) break;
        try { await handle(update); }
        catch (e) { console.error(`[update] ${e.status ?? 'internal error'}`); }
        offset = Math.max(offset, update.update_id + 1);
      }
    } catch (e) {
      console.error(`[polling] ${e.status ?? 'internal error'}`);
      if (e.status === 409) console.error('Pastikan hanya ada satu proses bot dan tidak ada webhook.');
      if (running) await sleep(delay);
      delay = Math.min(delay * 2, 30000);
    }
  }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
