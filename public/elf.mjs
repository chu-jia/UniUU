// The UU assistant in the bottom right corner, and the sprite images
import { h } from './fx.mjs';
import { tr } from './i18n.mjs';
import { store } from './api.mjs';

export const spirit = (stage, pose = 'front', alt = '') => h('img.spirit', { src: `img/s${stage}-${pose}.webp`, alt, draggable: false });
export const youyou = () => h('img.spirit', { src: 'img/youyou.webp', alt: '', draggable: false });

export function createHelper({ api, where, onError, demo }) {
  const elf = youyou(), log = h('div.log', { role: 'log', 'aria-live': 'polite' }), box = h('input', { id: 'elfask', placeholder: 'Ask me anything', maxLength: 1000, autocomplete: 'off', 'aria-label': 'Ask UU' });
  const send = h('button.main', {}, 'Ask'), ideas = h('div.chips');
  const panel = h('section.helper-panel', { hidden: true, 'aria-label': 'UU assistant' },
    h('div.row.split', {}, h('h2', {}, 'UU'), h('div', {}, h('button.quiet', { type: 'button', onclick: async () => { try { await api('elf.clear'); paint([]); } catch (e) { onError(e); } } }, 'Clear'), h('button.quiet', { type: 'button', onclick: () => toggle(false) }, 'Hide'))),
    log, ideas, h('form', { onsubmit: e => { e.preventDefault(); ask(box.value); } }, box, send),
    h('p.soft', {}, demo ? 'AI is not connected in the preview, so UU only answers questions about this site and the sample course.' : 'UU uses AI and can be wrong. Check anything important against your slides.'));
  const face = h('button.helper', { type: 'button', 'aria-expanded': 'false', 'aria-label': 'UU assistant, ask any time', title: 'Click to ask, drag to move', onclick: () => { if (!dragged) toggle(panel.hidden); } }, elf);
  const root = h('div.helper-box' + (demo ? '.lifted' : ''), {}, panel, face);
  const bubble = m => [h('p.me.pre', {}, m.q), h('div.it', {}, h('p.pre', {}, tr(m.a)), m.go ? h('a.btn', { href: '#' + m.go.to, onclick: () => { if (innerWidth < 700) toggle(false); } }, m.go.label) : null)];
  const paint = list => { log.replaceChildren(...(list.length ? list.flatMap(bubble) : [h('div.it', {}, h('p', {}, 'Hi, I’m UU. Ask me about anything unclear in class, or what to study next.'))])); log.scrollTop = log.scrollHeight; };
  let loaded = false, working = false, dragged = false;

  // UU can be dragged anywhere. The spot is kept as a share of the free space, so it survives another window size.
  const clamp = (v, max) => Math.max(0, Math.min(max, v)), GAP = 8;
  let spot = null; try { spot = JSON.parse(store.get('uniuu.uu')); if (!(spot?.x >= 0 && spot.x <= 1 && spot.y >= 0 && spot.y <= 1)) spot = null; } catch { /* no saved spot */ }
  const room = () => [innerWidth - face.offsetWidth - GAP * 2, innerHeight - face.offsetHeight - GAP * 2];
  function place() {
    if (!spot || !root.isConnected) return;
    const [rx, ry] = room(), x = GAP + spot.x * rx, y = GAP + spot.y * ry, below = y + face.offsetHeight + GAP;
    root.classList.add('moved'); face.style.left = x + 'px'; face.style.top = y + 'px';
    if (panel.hidden) return;
    // The panel opens on the side with more room; if neither has enough, it opens beside UU, or over UU on a phone
    const up = y - GAP * 2, down = innerHeight - below - GAP, s = panel.style;
    s.left = GAP + clamp(x + face.offsetWidth - panel.offsetWidth - GAP, innerWidth - panel.offsetWidth - GAP * 2) + 'px';
    const over = Math.max(up, down) < 500, w = panel.offsetWidth + GAP;
    if (over && x - w >= GAP) s.left = x - w + 'px'; else if (over && x + face.offsetWidth + w + GAP <= innerWidth) s.left = x + face.offsetWidth + GAP + 'px';
    s.top = over ? GAP + 'px' : up >= down ? 'auto' : below + 'px'; s.bottom = !over && up >= down ? innerHeight - y + GAP + 'px' : 'auto';
    s.maxHeight = Math.min(620, over ? innerHeight - GAP * 2 : Math.max(up, down)) + 'px';
  }
  const moveTo = (x, y) => { const [rx, ry] = room(); spot = { x: clamp((x - GAP) / rx, 1), y: clamp((y - GAP) / ry, 1) }; place(); };
  const keep = () => store.set('uniuu.uu', JSON.stringify(spot));
  let from = null;
  face.addEventListener('pointerdown', e => { if (e.button) return; const r = face.getBoundingClientRect(); dragged = false; from = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top }; for (const [n, fn] of ears) addEventListener(n, fn); });
  const move = e => {
    if (!from || e.pointerId !== from.id) return;
    if (!dragged) { if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 7) return; dragged = true; face.classList.add('drag'); }
    moveTo(e.clientX - from.dx, e.clientY - from.dy);
  };
  const drop = e => { if (from && e.pointerId !== from.id) return; if (dragged && from) keep(); from = null; face.classList.remove('drag'); for (const [n, fn] of ears) removeEventListener(n, fn); };
  const ears = [['pointermove', move], ['pointerup', drop], ['pointercancel', drop]];
  face.addEventListener('keydown', e => {
    dragged = false;
    const d = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key]; if (!d) return;
    e.preventDefault(); const r = face.getBoundingClientRect(); moveTo(r.left + d[0], r.top + d[1]); keep();
  });
  const refit = () => { if (root.isConnected) place(); else if (seen) removeEventListener('resize', refit); };
  let seen = false; addEventListener('resize', refit); requestAnimationFrame(() => { seen = true; place(); });

  async function toggle(show) {
    panel.hidden = !show; face.setAttribute('aria-expanded', String(show));
    if (!show) { face.focus({ preventScroll: true, focusVisible: false }); return; }
    place();
    if (!loaded) { try { const r = await api('elf.get'); loaded = true; paint(r.list); ideas.replaceChildren(...r.ideas.map(t => h('button', { type: 'button', onclick: () => ask(t) }, t))); } catch (e) { onError(e); } }
    if (matchMedia('(hover: hover)').matches) box.focus();
  }
  async function ask(q, extra = {}) {
    q = q.trim(); if (!q || working) return;
    working = true; send.disabled = true; box.value = ''; log.append(h('p.me.pre', {}, q), h('div.it.think', { 'aria-label': 'UU is thinking' }, h('i'), h('i'), h('i'))); log.scrollTop = log.scrollHeight; face.classList.add('thinking');
    try { paint((await api('elf.ask', { q, ...where(), ...extra })).list); } catch (e) { log.querySelector('.think')?.remove(); log.lastElementChild?.remove(); box.value = q; onError(e); } finally { working = false; send.disabled = false; face.classList.remove('thinking'); }
  }
  // Lets a page ask on the student's behalf, e.g. to explain the open slide
  root.ask = async (q, extra) => { if (panel.hidden) await toggle(true); return ask(q, extra); };
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) toggle(false); });
  return root;
}
