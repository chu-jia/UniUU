// 右下角的小精灵助手，和页面上会看人的小精灵
import { h, calm } from './fx.mjs';
import { paintElf, hash } from './paint.mjs';
export const elfColor = c => c.color ?? Math.abs(hash(c.id)) % 6;

// 一只活的小精灵：会眨眼，眼睛跟着鼠标
export function liveElf(color) {
  const c = h('canvas.elf', { width: 256, height: 300, 'aria-hidden': 'true' }), ctx = c.getContext('2d');
  let mood = 'open', gx = 0, gy = 0, key = '';
  const draw = () => { const k = `${mood}|${gx.toFixed(1)}|${gy.toFixed(1)}`; if (k === key) return; key = k; ctx.clearRect(0, 0, 256, 300); paintElf(ctx, color, mood, gx, gy); };
  const look = e => { if (!c.isConnected) { removeEventListener('pointermove', look); return; } const b = c.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height * .7, d = Math.hypot(x, y) + 60; gx = x / d; gy = y / d; draw(); };
  const blink = () => { if (mood === 'open') { mood = 'shut'; draw(); setTimeout(() => { if (mood === 'shut') { mood = 'open'; draw(); } }, 130); } setTimeout(() => { if (c.isConnected) blink(); }, 2200 + Math.random() * 3200); };
  draw(); if (!calm.matches) { setTimeout(() => { addEventListener('pointermove', look, { passive: true }); if (c.isConnected) blink(); }, 60); }
  c.mood = m => { mood = m; draw(); };
  return c;
}

export function createHelper({ api, where, onError, demo }) {
  const elf = liveElf(-1), log = h('div.log', { role: 'log', 'aria-live': 'polite' }), box = h('input', { id: 'elfask', placeholder: '问我什么都行', maxLength: 1000, autocomplete: 'off', 'aria-label': '问小优' });
  const send = h('button.main', {}, '问'), ideas = h('div.chips');
  const panel = h('section.helper-panel', { hidden: true, 'aria-label': '小优助手' },
    h('div.row.split', {}, h('h2', {}, '小优'), h('div', {}, h('button.quiet', { type: 'button', onclick: async () => { try { await api('elf.clear'); paint([]); } catch (e) { onError(e); } } }, '清空'), h('button.quiet', { type: 'button', onclick: () => toggle(false) }, '收起'))),
    log, ideas, h('form', { onsubmit: e => { e.preventDefault(); ask(box.value); } }, box, send),
    h('p.soft', {}, demo ? '预览版没有接 AI，小优只会回答关于这个网站和示例课的问题。' : '小优用的是 AI，可能会说错，重要内容请对照课件。'));
  const face = h('button.helper', { type: 'button', 'aria-expanded': 'false', 'aria-label': '小优助手，随时提问', onclick: () => toggle(panel.hidden) }, elf);
  const root = h('div.helper-box' + (demo ? '.lifted' : ''), {}, panel, face);
  const bubble = m => [h('p.me.pre', {}, m.q), h('div.it', {}, h('p.pre', {}, m.a), m.go ? h('a.btn', { href: '#' + m.go.to, onclick: () => { if (innerWidth < 700) toggle(false); } }, m.go.label) : null)];
  const paint = list => { log.replaceChildren(...(list.length ? list.flatMap(bubble) : [h('div.it', {}, h('p', {}, '你好，我是小优。课上没懂的、不知道下一步学什么的，都可以问我。'))])); log.scrollTop = log.scrollHeight; };
  let loaded = false, working = false;
  async function toggle(show) {
    panel.hidden = !show; face.setAttribute('aria-expanded', String(show)); elf.mood(show ? 'glad' : 'open');
    if (!show) { face.focus({ preventScroll: true }); return; }
    if (!loaded) { try { const r = await api('elf.get'); loaded = true; paint(r.list); ideas.replaceChildren(...r.ideas.map(t => h('button', { type: 'button', onclick: () => ask(t) }, t))); } catch (e) { onError(e); } }
    if (matchMedia('(hover: hover)').matches) box.focus();
  }
  async function ask(q) {
    q = q.trim(); if (!q || working) return;
    working = true; send.disabled = true; box.value = ''; log.append(h('p.me.pre', {}, q), h('div.it.think', { 'aria-label': '小优正在想' }, h('i'), h('i'), h('i'))); log.scrollTop = log.scrollHeight; elf.mood('open'); face.classList.add('thinking');
    try { paint((await api('elf.ask', { q, ...where() })).list); elf.mood('glad'); } catch (e) { log.querySelector('.think')?.remove(); log.lastElementChild?.remove(); box.value = q; onError(e); } finally { working = false; send.disabled = false; face.classList.remove('thinking'); }
  }
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) toggle(false); });
  return root;
}
