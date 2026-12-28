// UniUU 的树：每一次分叉都是一个「U」。同一个编号永远长成同一棵树。
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };

const TREE = ['#7F9BFF', '#8FD8FF', '#A9FFE0'];
const SAPLING = ['#FF9CCB', '#FFC2DC', '#FFE3EF'];

export function drawTree(ctx, x, y, size, seed, progress = 1, kind = 'tree', alpha = 1) {
  const r = rng(seed), pal = kind === 'tree' ? TREE : SAPLING;
  const levels = kind === 'tree' ? 5 : 1;
  const grown = Math.max(0.02, Math.min(1, progress)) * (levels + 1);
  ctx.save();
  ctx.lineCap = 'round'; ctx.globalAlpha = alpha;
  const line = (lv, w, path) => { ctx.strokeStyle = pal[Math.min(2, Math.floor(lv / 2))]; ctx.lineWidth = Math.max(0.7, w); ctx.beginPath(); path(); ctx.stroke(); };
  const bud = (bx, by, s) => {
    ctx.fillStyle = pal[2];
    ctx.globalAlpha = alpha * 0.18; ctx.beginPath(); ctx.arc(bx, by, s * 3.2, 0, 7); ctx.fill();
    ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(bx, by, s, 0, 7); ctx.fill();
  };
  const stem = size * (kind === 'tree' ? 0.24 : 0.4), t0 = Math.min(1, grown);
  line(0, size * 0.02, () => { ctx.moveTo(x, y); ctx.lineTo(x, y - stem * t0); });
  const fork = (fx, fy, w, h, lv) => {
    const g = Math.min(1, grown - lv);
    const jitter = [0.8 + r() * 0.4, 0.8 + r() * 0.4];
    if (g <= 0) return;
    const half = w / 2, rad = Math.min(half, h * 0.55);
    jitter.forEach((j, i) => {
      const s = i ? 1 : -1, top = fy - h * j;
      const len = half - rad + rad * 1.57 + Math.max(0, h * j - rad);
      ctx.setLineDash(g < 1 ? [len * g, len * 2] : []);
      line(lv, size * 0.018 * 0.8 ** lv, () => { ctx.moveTo(fx, fy); ctx.lineTo(fx + s * (half - rad), fy); ctx.arcTo(fx + s * half, fy, fx + s * half, fy - rad, rad); ctx.lineTo(fx + s * half, Math.min(top, fy - rad)); });
      ctx.setLineDash([]);
      const ex = fx + s * half, ey = Math.min(top, fy - rad);
      if (g < 1) return;
      if (lv < levels) fork(ex, ey, w * (0.5 + r() * 0.08), h * 0.76, lv + 1); else bud(ex, ey, Math.max(1, size * (kind === 'tree' ? 0.009 : 0.045)));
    });
  };
  if (grown > 1) fork(x, y - stem, size * (kind === 'tree' ? 0.4 : 0.42), size * (kind === 'tree' ? 0.23 : 0.4), 1);
  ctx.restore();
}

export function fit(canvas) {
  const d = Math.min(2, devicePixelRatio || 1), b = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, b.width * d); canvas.height = Math.max(1, b.height * d);
  const ctx = canvas.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
  return { ctx, w: b.width, h: b.height };
}

export function drawForest(canvas, { id, trees, saplings }) {
  const { ctx, w, h } = fit(canvas);
  const r = rng(hash(id)), horizon = h * 0.46;
  // 地面：一圈圈年轮
  ctx.strokeStyle = 'rgba(143,216,255,.16)';
  for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.ellipse(w / 2, h * 0.8, w * 0.1 * i, h * 0.045 * i, 0, 0, 7); ctx.stroke(); }
  const n = Math.min(trees, 90), m = Math.min(saplings, 40), all = [];
  const total = n + m;
  for (let i = 0; i < total; i++) {
    const a = i * 2.39996 + r() * 0.3, d = Math.sqrt((i + 0.35) / Math.max(total, 7));
    all.push({ kind: i < n ? 'tree' : 'sapling', x: w / 2 + Math.cos(a) * d * w * 0.44, z: Math.sin(a) * d, seed: hash(`${id}:${i < n ? 't' + i : 's' + (i - n)}`) });
  }
  all.sort((a, b) => a.z - b.z);
  const base = Math.min(h * 0.52, w * 0.46) * (total > 40 ? 0.55 : total > 14 ? 0.68 : 1);
  for (const t of all) {
    const depth = (t.z + 1) / 2, y = horizon + (h * 0.94 - horizon) * (0.25 + depth * 0.7);
    drawTree(ctx, t.x, y, base * (0.5 + depth * 0.5) * (t.kind === 'tree' ? 1 : 0.4), t.seed, 1, t.kind, 0.45 + depth * 0.55);
  }
}
