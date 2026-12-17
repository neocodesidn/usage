import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
export function limitHistory(messages, turns, maxChars) {
  const kept = [];
  let size = 0;
  // Preserve complete user/assistant pairs only, newest first.
  for (let i = messages.length - 2; i >= 0 && kept.length < turns * 2; i -= 2) {
    const pair = messages.slice(i, i + 2);
    if (pair[0]?.role !== 'user' || pair[1]?.role !== 'assistant' || pair.some(m => typeof m.content !== 'string')) break;
    const chars = pair[0].content.length + pair[1].content.length;
    if (size + chars > maxChars) break;
    kept.unshift(...pair);
    size += chars;
  }
  return kept;
}
export function historyStore(dir, turns, maxChars) {
  const file = id => {
    if (!/^\d+$/.test(String(id))) throw new Error('Invalid history ID');
    return join(dir, `${id}.json`);
  };
  return {
    async load(id) {
      try {
        const data = JSON.parse(await readFile(file(id), 'utf8'));
        if (!Array.isArray(data)) throw new Error('Invalid history');
        return limitHistory(data, turns, maxChars);
      } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
    },
    async save(id, messages) {
      const path = file(id);
      await mkdir(dir, { recursive: true, mode: 0o700 });
      await writeFile(`${path}.tmp`, JSON.stringify(limitHistory(messages, turns, maxChars)), { mode: 0o600 });
      await rename(`${path}.tmp`, path);
    }
  };
}
