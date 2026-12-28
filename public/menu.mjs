// logo 菜单：语言、联系、求助、评分。鼠标移到 logo 上，或点旁边的小箭头就会展开。
import { h } from './fx.mjs';
import { L, lang, exact } from './i18n.mjs';

export const CONTACT = 'chu.jia66@gmail.com'; // 换联系邮箱只改这里

// member：已经进入网站的人才能评分；onLang：切换语言后重画页面
export function logoMenu({ logo, member, demo, api, toast, onError, onLang }) {
  let timer = 0, loaded = false;
  const copy = async (text, ok) => { try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast(L`复制不了，请手动写信到 ${CONTACT}`); } };

  const langs = h('div.seg', { role: 'group', 'aria-label': '语言' }, [['en', 'English'], ['zh', '中文']].map(([k, t]) => h('button', { type: 'button', lang: k === 'zh' ? 'zh-CN' : 'en', 'aria-pressed': String(lang === k), onclick: () => { if (lang !== k) onLang(k); } }, t)));

  const box = h('textarea', { rows: 3, maxLength: 1500, placeholder: '哪里出错了，或者哪里不会用？', 'aria-label': '你的问题' });
  const letter = () => `${box.value.trim()}\n\n---\nUniUU ${location.hash || '#start'}`;
  const filled = e => { if (box.value.trim()) return true; e.preventDefault(); box.focus(); toast('请先写下你的问题。'); return false; };
  const mail = h('a.btn.solid', { href: `mailto:${CONTACT}`, onclick: e => { if (!filled(e)) return; mail.href = `mailto:${CONTACT}?subject=${encodeURIComponent('UniUU help')}&body=${encodeURIComponent(letter())}`; toast('邮件软件打开后，请在里面点发送。没有打开的话，点「复制」再自己发。'); } }, '用邮件发送');

  const score = h('p.soft', { role: 'status' }), stars = h('div.stars', { role: 'group', 'aria-label': '给 UniUU 打分' }, [1, 2, 3, 4, 5].map(n => h('button', { type: 'button', 'aria-label': L`${n} 星`, onclick: async () => { try { show(await api('rate.set', { stars: n })); toast('谢谢你的评分。'); } catch (e) { onError(e); } } }, '★')));
  const show = r => { stars.childNodes.forEach((b, i) => { b.classList.toggle('on', i < r.mine); b.setAttribute('aria-pressed', String(i + 1 === r.mine)); }); score.textContent = demo ? exact(r.mine ? '预览版的评分只存在你的浏览器里。' : '点星星打分') : r.count ? L`平均 ${r.average} 星，${r.count} 人评分` : exact('还没有人评分，来打第一个吧'); };

  const panel = h('div.menu', { hidden: true, id: 'logomenu' },
    h('section', {}, h('h3', {}, '语言'), langs),
    h('section', {}, h('h3', {}, '联系我们'), h('div.row', {}, h('a', { href: `mailto:${CONTACT}` }, CONTACT), h('button.quiet', { type: 'button', onclick: () => copy(CONTACT, '邮箱已复制。') }, '复制'))),
    h('section', {}, h('h3', {}, '求助'), box, h('div.row', {}, mail, h('button.quiet', { type: 'button', onclick: e => { if (filled(e)) copy(`${CONTACT}\n\n${letter()}`, '问题和邮箱已复制。'); } }, '复制'))),
    h('section', {}, h('h3', {}, '评分'), member ? [stars, score] : h('p.soft', {}, '进入 UniUU 以后就可以打分。')));
  const arrow = h('button.more', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'logomenu', 'aria-label': '语言、联系、求助和评分', onclick: () => open(panel.hidden) });
  const root = h('div.logo-menu', {}, logo, arrow, panel);

  function open(on) {
    clearTimeout(timer); if (panel.hidden === !on) return;
    panel.hidden = !on; arrow.setAttribute('aria-expanded', String(on));
    if (on) document.addEventListener('pointerdown', outside); else document.removeEventListener('pointerdown', outside);
    if (on && member && !loaded) { loaded = true; api('rate.get').then(show).catch(e => { loaded = false; onError(e); }); }
  }
  const outside = e => { if (!root.isConnected || !root.contains(e.target)) open(false); };
  root.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(() => open(true), 90); } });
  // 正在写问题时，鼠标移开也不收起
  root.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(() => { if (document.activeElement !== box && !box.value.trim()) open(false); }, 320); } });
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { open(false); arrow.focus(); } });
  return root;
}
