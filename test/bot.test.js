import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { routerClient, telegramClient } from '../src/api.js';
import { createHandler, splitMessage } from '../src/bot.js';
import { historyStore, limitHistory } from '../src/history.js';
const cfg = { users: new Set(['42']), prompt: 'test', turns: 2, maxChars: 5000 };
const update = (text, id = 42, type = 'private') => ({ message: { from: { id }, chat: { id, type }, text } });
const log = { warn() {}, error() {} };
test('router uses exact model, bearer and chat endpoint', async () => {
  const ai = routerClient({ base: 'https://example.com/v1', key: 'secret', model: 'combo', timeout: 1000 }, async (url, opts) => {
    assert.equal(url, 'https://example.com/v1/chat/completions');
    assert.equal(opts.headers.Authorization, 'Bearer secret');
    assert.deepEqual(JSON.parse(opts.body), { model: 'combo', messages: [{ role: 'user', content: 'hello' }], stream: false });
    return Response.json({ choices: [{ message: { content: 'hi' } }] });
  });
  assert.equal(await ai.chat([{ role: 'user', content: 'hello' }]), 'hi');
});
test('model listing and HTTP error', async () => {
  const cfg = { base: 'https://example.com/v1', key: 'secret', timeout: 1000 };
  assert.deepEqual(await routerClient(cfg, async () => Response.json({ data: [{ id: 'combo' }] })).models(), ['combo']);
  await assert.rejects(routerClient(cfg, async () => new Response('secret', { status: 429 })).chat([]), { message: '9Router: 429' });
});
test('telegram long polling parameters', async () => {
  const tg = telegramClient('123:abc', async (url, opts) => {
    assert.ok(url.endsWith('/getUpdates'));
    assert.deepEqual(JSON.parse(opts.body), { offset: 8, timeout: 25, allowed_updates: ['message'] });
    return Response.json({ ok: true, result: [] });
  });
  assert.deepEqual(await tg.getUpdates(8), []);
});
test('ordinary chat, persistent history and access control', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'neochat-'));
  try {
    const history = historyStore(dir, 2, 5000);
    const calls = [], sent = [];
    const tg = { typing: async () => {}, send: async (id, text) => sent.push(text) };
    const ai = { chat: async messages => { calls.push(messages); return 'answer'; } };
    const handle = createHandler(cfg, tg, ai, history, log);
    await handle(update('hello', 99)); await handle(update('hello', 42, 'group'));
    assert.equal(calls.length, 0); assert.equal(sent.length, 0);
    await handle(update('halo')); await handle(update('lanjut'));
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1].map(m => m.content), ['test', 'halo', 'answer', 'lanjut']);
    assert.equal((await historyStore(dir, 2, 5000).load('42')).length, 4);
    assert.deepEqual(await history.load('99'), []);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test('empty allowlist blocks all calls', async () => {
  const handle = createHandler({ ...cfg, users: new Set() }, {}, {}, {}, log);
  await handle(update('halo'));
});
test('failure returns friendly response and does not save', async () => {
  let saved = false; const sent = [];
  const handle = createHandler(cfg, { typing: async () => {}, send: async (_, t) => sent.push(t) }, { chat: async () => { throw Object.assign(new Error(), { status: 429 }); } }, { load: async () => [], save: async () => { saved = true; } }, log);
  await handle(update('halo'));
  assert.equal(saved, false); assert.match(sent[0], /rate limit/);
});
test('long output preserves surrogate pairs and content', () => {
  const value = 'x'.repeat(3899) + '😀' + 'a'.repeat(4100);
  const parts = splitMessage(value);
  assert.equal(parts.join(''), value);
  assert.ok(parts.every(p => p.length <= 3900 && !/[\uD800-\uDBFF]$/.test(p)));
});
test('history keeps complete newest pairs within bounds', () => {
  const pair = [{ role: 'user', content: '123' }, { role: 'assistant', content: '456' }];
  assert.deepEqual(limitHistory([...pair, ...pair], 1, 6), pair);
  assert.deepEqual(limitHistory(pair, 2, 5), []);
});
