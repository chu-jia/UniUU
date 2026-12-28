// 用一笔一笔的颜料画花和树。场景里的贴图、按钮上的小树都来自这里。
export const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const css = c => `rgb(${c.map(v => Math.max(0, Math.min(255, v | 0))).join()})`;

// 一笔：由几根并排的「笔毛」组成，明暗略有不同
function dab(ctx, x, y, len, w, ang, col, r, bend = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.lineCap = 'round';
  const n = Math.max(2, Math.min(7, w / 2.2 | 0));
  for (let i = 0; i < n; i++) {
    const o = (i / (n - 1) - .5) * w, k = (r() - .5) * 38 + (.5 - i / n) * 22;
    ctx.strokeStyle = css(col.map(v => v + k)); ctx.lineWidth = w / n * 1.7;
    const e = len * (1 - Math.abs(o / w) * .5) * (.86 + r() * .14);
    ctx.beginPath(); ctx.moveTo(0, o * .55); ctx.quadraticCurveTo(e * .5, o + bend, e, o * .7 + bend * .6); ctx.stroke();
  }
  ctx.restore();
}
function stem(ctx, cx, top, bottom, r, leaves = 3) {
  const g = hex('#4f8f4a'), sway = (r() - .5) * 26, W = 6;
  for (let i = 0; i < 26; i++) { const t = i / 26, y = top + (bottom - top) * t; dab(ctx, cx + Math.sin(t * 3) * sway, y, (bottom - top) / 20, W, Math.PI / 2 + Math.cos(t * 3) * sway * -.012, mix(g, hex('#1d4a35'), t), r); }
  for (let i = 0; i < leaves; i++) { const y = top + (bottom - top) * (.42 + i * .17), s = i % 2 ? 1 : -1; for (let j = 0; j < 3; j++) dab(ctx, cx, y + j * 5, 46 + r() * 24, 12, s > 0 ? -.7 - r() * .3 : Math.PI + .7 + r() * .3, mix(hex('#6fae57'), g, r()), r, s * 9); }
}
const ring = (ctx, x, y, n, inner, len, w, cols, r, squash = 1) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + (r() - .5) * .14; dab(ctx, x + Math.cos(a) * inner, y + Math.sin(a) * inner * squash, len * (.88 + r() * .2), w, Math.atan2(Math.sin(a) * squash, Math.cos(a)), cols[i % cols.length], r, (r() - .5) * 9); } };
const eye = (ctx, x, y, rad, a, b, r) => { for (let i = 0; i < 70; i++) { const t = r() * 6.28, d = Math.sqrt(r()) * rad; dab(ctx, x + Math.cos(t) * d, y + Math.sin(t) * d, 5, 5, r() * 6, mix(hex(a), hex(b), r()), r); } };

export const FLOWERS = [
  function daisy(c, r) { stem(c, 128, 130, 512, r); const p = ['#ffffff', '#e9ecff', '#d8defa'].map(hex); ring(c, 128, 120, 15, 16, 86, 27, [p[2]], r, .9); ring(c, 128, 120, 14, 14, 80, 22, p, r, .9); eye(c, 128, 120, 21, '#ffc93d', '#f08a24', r); },
  function poppy(c, r) { stem(c, 128, 140, 512, r, 2); const p = ['#ff5a57', '#ff7a68', '#e33b4b'].map(hex); ring(c, 128, 124, 9, 8, 88, 62, [p[2]], r, .86); ring(c, 128, 124, 11, 10, 72, 40, p, r, .86); eye(c, 128, 124, 17, '#2b1634', '#5b2b4a', r); },
  function rose(c, r) { stem(c, 128, 150, 512, r); const a = hex('#ff9fc0'), b = hex('#ffdbe6'), d = hex('#ec6f9b'); ring(c, 128, 120, 10, 18, 78, 58, [a, mix(a, d, .5)], r, .92); for (let k = 5; k > 0; k--) for (let i = 0; i < 4 + k * 2; i++) { const t = i / (4 + k * 2) * 6.28 + k, R = k * 13; dab(c, 128 + Math.cos(t) * R, 120 + Math.sin(t) * R * .92, 22 + k * 5, 17, t + 1.75, mix(mix(d, a, k / 5), b, r() * .8), r, -8); } },
  function lupine(c, r) { stem(c, 128, 300, 512, r, 3); for (let i = 0; i < 170; i++) { const t = i / 170, y = 330 - t * 318, w = 46 * Math.sin(Math.min(1, (1 - t) * 1.6 + .08) * 1.57), s = (r() - .5) * 2; dab(c, 128 + s * w, y, 23, 14, s * .9 - .5 + (s < 0 ? Math.PI : 0), mix(hex('#4166e8'), hex(r() < .3 ? '#c4ccff' : '#7c96ff'), r()), r, 4); } },
  function buttercup(c, r) { stem(c, 128, 140, 512, r, 2); const p = ['#ffd24a', '#ffe07e', '#f7ae2b'].map(hex); ring(c, 128, 124, 8, 6, 82, 54, [p[2]], r, .84); ring(c, 128, 124, 9, 8, 74, 40, p, r, .84); eye(c, 128, 124, 15, '#c9691a', '#ffe9a0', r); },
  function tulip(c, r) { stem(c, 128, 200, 512, r, 2); const p = ['#b79bff', '#d9c9ff', '#8d6cf0'].map(hex); for (let i = -3; i < 4; i++) for (let j = 0; j < 3; j++) dab(c, 128 + i * 9, 208, 118 - Math.abs(i) * 7 + r() * 12, 25, -1.57 + i * .13, p[(i + 3 + j) % 3], r, i * 5); },
  function tuft(c, r) { for (let i = 0; i < 60; i++) { const x = 128 + (r() - .5) * 110; dab(c, x, 512, 150 + r() * 200, 8, -1.57 + (x - 128) * .006 + (r() - .5) * .3, mix(hex('#2f7a55'), hex('#a7dd84'), r()), r, (r() - .5) * 34); } for (let i = 0; i < 26; i++) ring(c, 40 + r() * 176, 150 + r() * 190, 6, 2, 13, 8, [hex(r() < .5 ? '#ffffff' : '#ffc4da')], r); },
  function sprout(c, r) { stem(c, 128, 250, 512, r, 0); for (const s of [-1, 1]) for (let j = 0; j < 9; j++) dab(c, 128, 380 - j * 3, 92 - j * 2, 20, s > 0 ? -.85 + j * .05 : Math.PI + .85 - j * .05, mix(hex('#ff8fba'), hex('#ffe0ec'), r()), r, s * 16); for (let j = 0; j < 14; j++) dab(c, 128, 270, 70 + r() * 20, 16, -1.57 + (j - 6.5) * .1, mix(hex('#ff6fa6'), hex('#ffd0e1'), r()), r); },
];

export const TREE_KINDS = [['#176b5b', '#3fbf8f', '#c9f7c5'], ['#b8447a', '#ff93bb', '#ffe3ec'], ['#3f49b8', '#8a9bff', '#dfe4ff'], ['#c2691d', '#ffbe4d', '#fff0b8']];
export const kindOf = seed => Math.abs(seed) % 4;

// 画布约定 512×640，树根在 (256, 636)。progress 决定画到第几笔。
export function paintTree(ctx, seed, progress = 1) {
  const r = rng(seed), [lo, mid, hi] = TREE_KINDS[kindOf(seed)].map(hex), ops = [];
  const lean = (r() - .5) * 50, bark = hex('#6b4a63'), dark = hex('#3a2744');
  for (let i = 0; i < 46; i++) { const t = i / 46, w = 40 * (1 - t * .62) + (t < .1 ? 16 : 0); ops.push([256 + Math.sin(t * 2.4) * lean, 636 - t * 300, 22, w, -1.57 + Math.cos(t * 2.4) * lean * .004, mix(dark, bark, r()), 0]); }
  const tips = [];
  for (let b = 0; b < 6; b++) { const s = b % 2 ? 1 : -1, x0 = 256 + lean * .8, y0 = 390 - b * 12, a = -1.57 + s * (.3 + b * .13), L = 120 + r() * 50; for (let i = 0; i < 9; i++) ops.push([x0 + Math.cos(a) * L * i / 9, y0 + Math.sin(a) * L * i / 9, 20, 15 - i, a, mix(dark, bark, r()), 0]); tips.push([x0 + Math.cos(a) * L, y0 + Math.sin(a) * L]); }
  const blobs = [...tips.map(([x, y]) => [x, y, 74 + r() * 22]), [256 + lean, 215, 104], [205 + lean, 160, 76], [312 + lean, 156, 78], [256 + lean, 104, 66]];
  for (let layer = 0; layer < 3; layer++) for (const [bx, by, br] of blobs) for (let i = 0; i < [44, 40, 24][layer]; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * br * [1, .92, .74][layer], x = bx + Math.cos(a) * d - layer * 7, y = by + Math.sin(a) * d * .84 - layer * 10;
    const lit = Math.max(0, Math.min(1, .5 - (y - by) / br * .5 - (x - bx) / br * .28));
    ops.push([x, y, 17 + r() * 15, 12 + r() * 7, r() * 1.4 - 1.2, layer === 2 ? mix(mid, hi, .35 + lit * .65) : mix(lo, mid, lit * (layer ? 1 : .45)), 5]);
  }
  const n = Math.floor(ops.length * Math.max(.015, Math.min(1, progress)));
  for (let i = 0; i < n; i++) { const o = ops[i]; dab(ctx, o[0], o[1], o[2], o[3], o[4], o[5], r, o[6]); }
}

export function treeIcon(canvas, seed, progress = 1, ghost = false) {
  const b = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.max(1, b.width * d); canvas.height = Math.max(1, b.height * d);
  const ctx = canvas.getContext('2d'), k = Math.min(canvas.width / 440, canvas.height / 640);
  const put = (p, a) => { ctx.save(); ctx.globalAlpha = a; ctx.translate(canvas.width / 2 - 256 * k, canvas.height - 640 * k); ctx.scale(k, k); paintTree(ctx, seed, p); ctx.restore(); };
  if (ghost) put(1, .22);
  put(progress, 1);
}

// ---------- 小精灵「小U」：身体是一个 U，两只圆耳朵 ----------
export const ELF_COLORS = [['#e0578c', '#ff9fc0', '#ffe0ea'], ['#2f8f78', '#7fdcb8', '#dcfbea'], ['#4a5fd0', '#97a9ff', '#e2e7ff'], ['#d07a1e', '#ffc25c', '#fff0c4'], ['#7a4fc4', '#bd9bff', '#eee2ff'], ['#c4503d', '#ff9a83', '#ffe2d8']];
const HELPER = ['#c78a1b', '#ffd766', '#fff6d2'];
const bodies = new Map();
// 画布约定 256×300，脚底在 y=292。颜色编号 -1 是戴眼镜的助手。
function elfBody(color) {
  if (bodies.has(color)) return bodies.get(color);
  const c = document.createElement('canvas'); c.width = 256; c.height = 300;
  const x = c.getContext('2d'), r = rng(color * 31 + 77), [lo, mid, hi] = (color < 0 ? HELPER : ELF_COLORS[color % 6]).map(hex);
  for (const fx of [96, 160]) for (let i = 0; i < 16; i++) dab(x, fx - 14, 276 + r() * 10, 30, 9, (r() - .5) * .3, mix(lo, mid, r() * .5), r);
  const fur = (cx, cy, rx, ry, n) => { for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()), px = cx + Math.cos(a) * d * rx, py = cy + Math.sin(a) * d * ry, lit = Math.max(0, Math.min(1, .62 - (py - cy) / ry * .42 - (px - cx) / rx * .24)); dab(x, px, py, 15 + r() * 9, 11, a + (r() - .5) * .8, lit < .5 ? mix(lo, mid, lit * 2) : mix(mid, hi, (lit - .5) * 1.5), r, 2); } };
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const t = i / 8; fur(128 + s * (62 - t * 8), 176 - t * 118, 27 - t * 3, 26, 26); }
  fur(128, 212, 82, 62, 330); fur(128, 226, 46, 34, 70);
  bodies.set(color, c); return c;
}
// mood：open 睁眼、shut 眨眼、glad 开心。gx、gy 是目光方向（-1 到 1）
export function paintElf(ctx, color, mood = 'open', gx = 0, gy = 0) {
  ctx.drawImage(elfBody(color), 0, 0);
  const dark = '#2a2238', y = 208 + gy * 5, dx = gx * 7;
  ctx.fillStyle = 'rgba(255,95,130,.42)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(128 + s * 54 + dx * .5, 232, 13, 8, 0, 0, 7); ctx.fill(); }
  ctx.lineCap = 'round'; ctx.strokeStyle = dark; ctx.lineWidth = 6;
  for (const s of [-1, 1]) {
    const ex = 128 + s * 31 + dx; ctx.beginPath();
    if (mood === 'open') { ctx.fillStyle = dark; ctx.ellipse(ex, y, 10.5, 14, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex - 3 + gx * 3, y - 5 + gy * 3, 4.4, 0, 7); ctx.fill(); }
    else if (mood === 'glad') { ctx.arc(ex, y + 6, 10, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); } else { ctx.moveTo(ex - 9, y + 3); ctx.lineTo(ex + 9, y + 3); ctx.stroke(); }
  }
  ctx.lineWidth = 5; ctx.beginPath();
  if (mood === 'glad') { ctx.fillStyle = '#8c2f4a'; ctx.arc(128 + dx, 231, 11, 0, Math.PI); ctx.fill(); } else { ctx.arc(128 + dx, 227, 8, .25, Math.PI - .25); ctx.stroke(); }
  if (color < 0) { ctx.strokeStyle = '#3b2d6b'; ctx.lineWidth = 5; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(128 + s * 31 + dx * .7, 208, 23, 0, 7); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(120 + dx * .7, 206); ctx.quadraticCurveTo(128 + dx * .7, 201, 136 + dx * .7, 206); ctx.stroke(); }
}
