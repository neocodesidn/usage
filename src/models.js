import { routerConfig } from './config.js';
import { routerClient } from './api.js';
try {
  const models = await routerClient(routerConfig(false)).models();
  console.log(models.length ? models.join('\n') : 'Tidak ada model yang dikembalikan API.');
} catch (e) { console.error(e.message); process.exitCode = 1; }
