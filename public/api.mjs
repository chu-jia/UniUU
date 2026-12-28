// Use the server when there is one. Without it (a static preview), the same rules run in the browser.
const mem = {};
export const store = {
  get(k) { try { return localStorage.getItem(k) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch { /* storage blocked: keep it in memory */ } },
  del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch { /* same as above */ } },
};

export let demo = false;
let local = null;

export async function connect() {
  try {
    const r = await fetch('api', { signal: AbortSignal.timeout(4000) });
    if (r.ok && (await r.json()).uniuu) return;
  } catch { /* no server */ }
  demo = true;
  const { createCore, emptyState } = await import('./core.mjs');
  let state;
  try { state = JSON.parse(store.get('uniuu.db2')) || emptyState(); } catch { state = emptyState(); }
  local = createCore({ state, save: () => store.set('uniuu.db2', JSON.stringify(state)) });
}

const tokenKey = () => (demo ? 'uniuu.token.demo2' : 'uniuu.token');
export const session = { get: () => store.get(tokenKey()), set: t => store.set(tokenKey(), t), clear: () => store.del(tokenKey()) };

export async function api(action, payload) {
  if (local) return local(session.get(), action, payload);
  let r;
  try {
    r = await fetch('api', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session.get() || ''}` }, body: JSON.stringify({ action, payload }) });
  } catch { throw new Error('Cannot reach the server. Check your connection and try again.'); }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw Object.assign(new Error(j?.error?.message || 'The server had a problem. Please try again.'), { code: j?.error?.code });
  return j.data;
}
