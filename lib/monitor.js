import { createHash, timingSafeEqual } from 'node:crypto';
const hash = (v) => createHash('sha256').update(v).digest();
export function authorized(header, token) {
  return typeof token === 'string' && token.length >= 32 && typeof header === 'string' && timingSafeEqual(hash(header), hash(`Bearer ${token}`));
}
export function loadAccounts(value) {
  const list = JSON.parse(value || '[]');
  if (!Array.isArray(list)) throw Error('Invalid account configuration');
  const ids = new Set(), keys = new Set();
  for (const a of list) {
    if (!a || typeof a.id !== 'string' || !/^[\w-]{1,64}$/.test(a.id) || typeof a.name !== 'string' || !a.name.trim() || a.name.length > 100 || typeof a.key !== 'string' || !/^inferway_live_[\w-]+$/.test(a.key) || ids.has(a.id) || keys.has(a.key)) throw Error('Invalid or duplicate account configuration');
    ids.add(a.id); keys.add(a.key);
  }
  return list;
}
const allowedMetrics = /^(?:total_tokens|input_tokens|output_tokens|prompt_tokens|completion_tokens|cached_tokens|reasoning_tokens|tokens|token_equivalents|used_tokens|remaining_tokens|limit_tokens|daily_limit|daily_used|daily_remaining|requests|request_count|total_requests|successful_requests|failed_requests|cost|total_cost|cost_usd|total_cost_usd|balance|balance_usd|available_balance|available_balance_usd|credits|remaining|used|limit|quota|amount|count)$/i;
const structural = /^(?:data|usage|summary|totals|total|wallet|billing|free|free_tier|free_quota|quota|quotas|limits|models|by_model|daily|items|results|period|window|today|breakdown|rows|[0-9]+)$/i;
export function extractMetrics(body) {
  const out = [];
  function walk(obj, path = [], depth = 0) {
    if (!obj || typeof obj !== 'object' || depth > 7 || out.length >= 100) return;
    for (const [k,v] of Object.entries(obj).slice(0,100)) {
      if (out.length >= 100) break;
      if (allowedMetrics.test(k) && (typeof v === 'number' || (typeof v === 'string' && /^-?\d+(?:\.\d+)?$/.test(v))) && Number.isFinite(Number(v))) out.push({path: [...path,k].join('.'), value:Number(v)});
      else if (structural.test(k)) walk(v, [...path,k], depth+1);
    }
  }
  walk(body); return out;
}
export async function checkEndpoint(endpoint, key, fetcher = fetch) {
  try {
    const response = await fetcher(`https://api.inferway.ai/v1/${endpoint}`, {headers:{Authorization:`Bearer ${key}`,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(10000),cache:'no-store'});
    if (!response.ok) return {status:response.status, state:[401,403].includes(response.status)?'access_denied':response.status===429?'rate_limited':'error',metrics:[]};
    const data = await response.json();
    const metrics = extractMetrics(data);
    return {status:response.status,state:metrics.length?'available':'unmapped',metrics};
  } catch { return {status:null,state:'unreachable',metrics:[]}; }
}
export async function checkAccount(account, fetcher = fetch) {
  const [usage,billing] = await Promise.all(['usage','billing'].map(e=>checkEndpoint(e,account.key,fetcher)));
  return {id:account.id,name:account.name,usage,billing,checkedAt:new Date().toISOString()};
}
