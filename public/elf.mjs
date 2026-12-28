// 右下角的小精灵助手，和页面上会看人的小精灵
import { h } from './fx.mjs';
import { tr } from './i18n.mjs';

export const spirit = (stage, pose = 'front', alt = '') => h('img.spirit', { src: `img/s${stage}-${pose}.webp`, alt, draggable: false });
export const youyou = () => h('img.spirit', { src: 'img/youyou.webp', alt: '', draggable: false });

export function createHelper({ api, where, onError, demo }) {
  const elf = youyou(), log = h('div.log', { role: 'log', 'aria-live': 'polite' }), box = h('input', { id: 'elfask', placeholder: '问我什么都行', maxLength: 1000, autocomplete: 'off', 'aria-label': '问小优' });
  const send = h('button.main', {}, '问'), ideas = h('div.chips');
  const panel = h('section.helper-panel', { hidden: true, 'aria-label': '小优助手' },
    h('div.row.split', {}, h('h2', {}, '小优'), h('div', {}, h('button.quiet', { type: 'button', onclick: async () => { try { await api('elf.clear'); paint([]); } catch (e) { onError(e); } } }, '清空'), h('button.quiet', { type: 'button', onclick: () => toggle(false) }, '收起'))),
    log, ideas, h('form', { onsubmit: e => { e.preventDefault(); ask(box.value); } }, box, send),
    h('p.soft', {}, demo ? '预览版没有接 AI，小优只会回答关于这个网站和示例课的问题。' : '小优用的是 AI，可能会说错，重要内容请对照课件。'));
  const face = h('button.helper', { type: 'button', 'aria-expanded': 'false', 'aria-label': '小优助手，随时提问', onclick: () => toggle(panel.hidden) }, elf);
  const root = h('div.helper-box' + (demo ? '.lifted' : ''), {}, panel, face);
  const bubble = m => [h('p.me.pre', {}, m.q), h('div.it', {}, h('p.pre', {}, tr(m.a)), m.go ? h('a.btn', { href: '#' + m.go.to, onclick: () => { if (innerWidth < 700) toggle(false); } }, m.go.label) : null)];
  const paint = list => { log.replaceChildren(...(list.length ? list.flatMap(bubble) : [h('div.it', {}, h('p', {}, '你好，我是小优。课上没懂的、不知道下一步学什么的，都可以问我。'))])); log.scrollTop = log.scrollHeight; };
  let loaded = false, working = false;
  async function toggle(show) {
    panel.hidden = !show; face.setAttribute('aria-expanded', String(show));
    if (!show) { face.focus({ preventScroll: true }); return; }
    if (!loaded) { try { const r = await api('elf.get'); loaded = true; paint(r.list); ideas.replaceChildren(...r.ideas.map(t => h('button', { type: 'button', onclick: () => ask(t) }, t))); } catch (e) { onError(e); } }
    if (matchMedia('(hover: hover)').matches) box.focus();
  }
  async function ask(q) {
    q = q.trim(); if (!q || working) return;
    working = true; send.disabled = true; box.value = ''; log.append(h('p.me.pre', {}, q), h('div.it.think', { 'aria-label': '小优正在想' }, h('i'), h('i'), h('i'))); log.scrollTop = log.scrollHeight; face.classList.add('thinking');
    try { paint((await api('elf.ask', { q, ...where() })).list); } catch (e) { log.querySelector('.think')?.remove(); log.lastElementChild?.remove(); box.value = q; onError(e); } finally { working = false; send.disabled = false; face.classList.remove('thinking'); }
  }
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) toggle(false); });
  return root;
}
