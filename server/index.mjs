import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCore, emptyState, AppError } from '../public/core.mjs';
import { createAI } from './ai.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile)) for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
  if (m && m[2] && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
}

const dataDir = process.env.DATA_DIR || path.join(root, 'data');
const dbFile = path.join(dataDir, 'db.json');
fs.mkdirSync(dataDir, { recursive: true });
const state = fs.existsSync(dbFile) ? JSON.parse(fs.readFileSync(dbFile, 'utf8')) : emptyState();

// Write to a temporary file, then rename: a power cut halfway cannot damage the data.
let writing = Promise.resolve(), dirty = false;
const save = () => {
  if (dirty) return writing;
  dirty = true;
  return writing = writing.catch(() => {}).then(async () => {
    dirty = false;
    await fs.promises.writeFile(dbFile + '.tmp', JSON.stringify(state));
    await fs.promises.rename(dbFile + '.tmp', dbFile);
  });
};

const ai = createAI(process.env);
const call = createCore({ state, save, ai, dailyLimit: Number(process.env.AI_DAILY_LIMIT) || 80 });

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' };
const pub = path.join(root, 'public');
const HEADERS = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'x-frame-options': 'DENY',
  'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
};
const MAX = 10 * 1024 * 1024;
const readBody = req => new Promise((ok, no) => {
  const chunks = []; let size = 0;
  req.on('data', c => { size += c.length; if (size > MAX) { no(new AppError('INPUT', 'Too large. Please compress it first.')); req.resume(); req.removeAllListeners('data'); } else chunks.push(c); });
  req.on('end', () => ok(Buffer.concat(chunks).toString('utf8')));
  req.on('error', no);
});

http.createServer(async (req, res) => {
  const json = (status, data) => { res.writeHead(status, { ...HEADERS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/api') {
      if (req.method === 'GET') return json(200, { ok: true, uniuu: 1 });
      if (req.method !== 'POST' || !String(req.headers['content-type']).startsWith('application/json')) return json(405, { error: { code: 'INPUT', message: 'Wrong request method' } });
      let body;
      try { body = JSON.parse(await readBody(req)); } catch (e) { throw e instanceof AppError ? e : new AppError('INPUT', 'Bad request format'); }
      const token = (req.headers.authorization || '').replace(/^Bearer /, '');
      return json(200, { data: await call(token, String(body?.action), body?.payload) });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, HEADERS); return res.end(); }
    const file = path.join(pub, path.normalize(decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
    if (!file.startsWith(pub + path.sep)) { res.writeHead(404, HEADERS); return res.end(); }
    const buf = await fs.promises.readFile(file);
    res.writeHead(200, { ...HEADERS, 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': file.includes('vendor') ? 'public, max-age=86400' : 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : buf);
  } catch (e) {
    if (e instanceof AppError) return json({ AUTH: 401, NOT_FOUND: 404, FORBIDDEN: 403, LIMIT: 429, AI: 502, NO_AI: 503 }[e.code] || 400, { error: { code: e.code, message: e.message } });
    if (e.code === 'ENOENT' || e.code === 'EISDIR' || e instanceof URIError) { res.writeHead(404, HEADERS); return res.end('Not found'); }
    console.error(e);
    json(500, { error: { code: 'SERVER', message: 'The server had a problem. Please try again.' } });
  }
}).listen(Number(process.env.PORT) || 3000, process.env.HOST || (process.env.RENDER ? '0.0.0.0' : '127.0.0.1'), function () {
  console.log(`UniUU is running: http://localhost:${this.address().port}  AI: ${ai ? 'connected' : 'not connected (sample course only)'}`);
});
