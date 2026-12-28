// Where the data lives: Supabase when it is configured, otherwise one JSON file.
import fs from 'node:fs';
import path from 'node:path';

// Runs one write at a time; calls that arrive meanwhile share the next one
const queue = write => { let last = Promise.resolve(), waiting = false; return () => { if (waiting) return last; waiting = true; return last = last.catch(() => {}).then(() => { waiting = false; return write(); }); }; };

export function fileStore(dir, empty) {
  const file = path.join(dir, 'db.json'); fs.mkdirSync(dir, { recursive: true });
  const state = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : empty();
  // Write to a temporary file, then rename: a power cut halfway cannot damage the data.
  return { state, name: 'file', save: queue(async () => { await fs.promises.writeFile(file + '.tmp', JSON.stringify(state)); await fs.promises.rename(file + '.tmp', file); }) };
}

// Every user, course, lesson and so on is one row, and only rows that changed are sent.
export async function supabaseStore({ url, key, empty, fetchFn = fetch, pause = 400 }) {
  const base = `${url.replace(/\/+$/, '').replace(/\/rest\/v1$/, '')}/rest/v1/records`, state = empty(), sent = new Map();
  const ask = async (query, opt = {}) => {
    for (let i = 0; ; i++) {
      let r; try { r = await fetchFn(base + query, { ...opt, signal: AbortSignal.timeout(20000), headers: { apikey: key, 'content-type': 'application/json', ...opt.headers } }); } catch (e) { if (i >= 2) throw new Error(`Supabase cannot be reached: ${e.message}`); }
      if (r?.ok) return r; if (r && r.status < 500 && r.status !== 429 || i >= 2) throw new Error(`Supabase answered ${r?.status}: ${(await r?.text() || '').slice(0, 300)}`);
      await new Promise(ok => setTimeout(ok, pause * 3 ** i));
    }
  };
  const tag = (kind, id) => `${kind}\n${id}`;
  for (let from = 0; ;) { const rows = await (await ask(`?select=kind,id,data&order=kind,id&limit=1000&offset=${from}`)).json(); for (const { kind, id, data } of rows) { sent.set(tag(kind, id), data); if (kind === 'list') state[id] = JSON.parse(data); else (state[kind] ||= {})[id] = JSON.parse(data); } if (!rows.length) break; from += rows.length; }
  const write = async () => {
    const seen = new Set(), rows = []; const look = (kind, id, v) => { const t = tag(kind, id), data = JSON.stringify(v); seen.add(t); if (sent.get(t) !== data) rows.push({ kind, id, data }); };
    for (const [kind, v] of Object.entries(state)) { if (Array.isArray(v)) look('list', kind, v); else if (v && typeof v === 'object') for (const [id, x] of Object.entries(v)) look(kind, id, x); }
    const gone = [...sent.keys()].filter(t => !seen.has(t));
    for (let i = 0; i < rows.length;) { let n = 0, size = 0; while (i + n < rows.length && n < 300 && (n === 0 || size < 2e6)) size += rows[i + n++].data.length; const part = rows.slice(i, i + n); await ask('?on_conflict=kind,id', { method: 'POST', body: JSON.stringify(part.map(r => ({ ...r, updated_at: new Date().toISOString() }))), headers: { prefer: 'resolution=merge-duplicates,return=minimal' } }); for (const r of part) sent.set(tag(r.kind, r.id), r.data); i += n; }
    const by = {}; for (const t of gone) { const [kind, id] = t.split('\n'); (by[kind] ||= []).push(id); }
    for (const [kind, ids] of Object.entries(by)) for (let i = 0; i < ids.length; i += 50) { const part = ids.slice(i, i + 50); await ask(`?kind=eq.${encodeURIComponent(kind)}&id=in.(${encodeURIComponent(part.map(x => `"${x.replace(/["\\]/g, '\\$&')}"`).join(','))})`, { method: 'DELETE', headers: { prefer: 'return=minimal' } }); for (const id of part) sent.delete(tag(kind, id)); }
  };
  return { state, name: 'Supabase', save: queue(write) };
}
