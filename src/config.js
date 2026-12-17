function number(name, fallback, min, max) {
  const value = Number(process.env[name] || fallback);
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`${name} harus antara ${min} dan ${max}`);
  return value;
}
export function routerConfig(requireModel = true) {
  const base = process.env.ROUTER_BASE_URL?.trim();
  const key = process.env.ROUTER_API_KEY?.trim();
  const model = process.env.ROUTER_MODEL?.trim();
  if (!base || !key || (requireModel && !model)) throw new Error('Isi ROUTER_BASE_URL, ROUTER_API_KEY dan (untuk chat) ROUTER_MODEL di .env');
  const url = new URL(base);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error('ROUTER_BASE_URL tidak valid');
  const path = url.pathname.replace(/\/+$/, '');
  url.pathname = path.endsWith('/v1') ? path : `${path}/v1`;
  return { base: url.toString().replace(/\/$/, ''), key, model, timeout: number('ROUTER_TIMEOUT_MS', 90000, 1000, 300000) };
}
export function config() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token || !/^\d+:[\w-]+$/.test(token)) throw new Error('Isi TELEGRAM_BOT_TOKEN dari BotFather');
  const ids = (process.env.TELEGRAM_ALLOWED_USERS || '').split(',').map(v => v.trim()).filter(Boolean);
  if (ids.some(v => !/^\d+$/.test(v))) throw new Error('TELEGRAM_ALLOWED_USERS harus berisi ID numerik');
  return { token, users: new Set(ids), router: routerConfig(), prompt: process.env.SYSTEM_PROMPT || 'Kamu asisten AI. Jawab dalam bahasa pengguna.', turns: number('HISTORY_TURNS', 12, 1, 100), maxChars: number('HISTORY_MAX_CHARS', 24000, 4096, 200000), dataDir: process.env.DATA_DIR || './data' };
}
