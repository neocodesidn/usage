export class ApiError extends Error {
  constructor(service, status, reason = '') {
    super(`${service}: ${status}${reason ? ` (${reason})` : ''}`);
    this.status = status;
  }
}
async function request(service, url, options, timeout, fetcher) {
  let response;
  try {
    response = await fetcher(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(timeout) });
  } catch (e) {
    // Never log URL, headers or upstream error body: they may contain secrets.
    throw new ApiError(service, e.name === 'TimeoutError' || e.name === 'AbortError' ? 'timeout' : 'network');
  }
  if (!response.ok) throw new ApiError(service, response.status);
  try { return await response.json(); }
  catch { throw new ApiError(service, 'invalid JSON'); }
}
export function routerClient(cfg, fetcher = fetch) {
  const call = (path, body) => request('9Router', `${cfg.base}/${path}`, {
    method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {})
  }, cfg.timeout, fetcher);
  return {
    async models() {
      const result = await call('models');
      if (!Array.isArray(result.data)) throw new ApiError('9Router', 'invalid model list');
      return result.data.map(m => m?.id).filter(id => typeof id === 'string');
    },
    async chat(messages) {
      const result = await call('chat/completions', { model: cfg.model, messages, stream: false });
      const answer = result?.choices?.[0]?.message?.content;
      if (typeof answer !== 'string' || !answer.trim()) throw new ApiError('9Router', 'empty response');
      return answer.trim();
    }
  };
}
export function telegramClient(token, fetcher = fetch) {
  const call = async (method, payload = {}, timeout = 20000) => {
    const result = await request('Telegram', `https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    }, timeout, fetcher);
    if (!result?.ok) throw new ApiError('Telegram', result?.error_code || 'invalid response');
    return result.result;
  };
  return {
    getMe: () => call('getMe'),
    getWebhookInfo: () => call('getWebhookInfo'),
    getUpdates: offset => call('getUpdates', { offset, timeout: 25, allowed_updates: ['message'] }, 40000),
    typing: chat_id => call('sendChatAction', { chat_id, action: 'typing' }),
    send: (chat_id, text) => call('sendMessage', { chat_id, text, link_preview_options: { is_disabled: true } })
  };
}
