// 有服务器就连服务器；没有（例如静态预览）就在浏览器里运行同一套规则。
const mem = {};
export const store = {
  get(k) { try { return localStorage.getItem(k) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch { /* 存不了就只留在内存 */ } },
  del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch { /* 同上 */ } },
};

export let demo = false;
let local = null;

export async function connect() {
  try {
    const r = await fetch('api', { signal: AbortSignal.timeout(4000) });
    if (r.ok && (await r.json()).uniuu) return;
  } catch { /* 没有服务器 */ }
  demo = true;
  const { createCore, emptyState } = await import('./core.mjs');
  let state;
  try { state = JSON.parse(store.get('uniuu.db')) || emptyState(); } catch { state = emptyState(); }
  local = createCore({ state, save: () => store.set('uniuu.db', JSON.stringify(state)) });
}

const tokenKey = () => (demo ? 'uniuu.token.demo' : 'uniuu.token');
export const session = { get: () => store.get(tokenKey()), set: t => store.set(tokenKey(), t), clear: () => store.del(tokenKey()) };

export async function api(action, payload) {
  if (local) return local(session.get(), action, payload);
  let r;
  try {
    r = await fetch('api', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session.get() || ''}` }, body: JSON.stringify({ action, payload }) });
  } catch { throw new Error('连不上服务器，请检查网络后再试。'); }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw Object.assign(new Error(j?.error?.message || '服务器出错了，请再试一次。'), { code: j?.error?.code });
  return j.data;
}
