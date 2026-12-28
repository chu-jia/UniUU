// 语言。界面文字在代码里写中文，英文对照在 en.mjs。默认英文，logo 菜单里可以切换。
import { EN } from './en.mjs';
import { store } from './api.mjs';

export let lang = store.get('uniuu.lang') === 'zh' ? 'zh' : 'en';
const mark = () => { document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'; document.title = lang === 'zh' ? 'UniUU 有你优优' : 'UniUU'; };
export function setLang(l) { lang = l; store.set('uniuu.lang', l); mark(); }
mark();

const has = s => Object.hasOwn(EN, s);
// {0} 填第 0 个值；{0|tree|trees} 按数量选单数或复数
const fill = (s, args) => s.replace(/\{(\d)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i, one, many) => (one === undefined ? args[i] : Number(args[i]) === 1 ? one : many));
// 整句对照：找不到就原样返回，所以同学自己写的内容不会被改
export const exact = s => (lang === 'en' && typeof s === 'string' && has(s) ? EN[s] : s);
// 带数字或名字的句子：L`第 ${n} 页`
export const L = (parts, ...args) => { const a = args.map(exact), key = parts.reduce((s, p, i) => s + (i ? `{${i - 1}}` : '') + p, ''); return fill(lang === 'en' ? EN[key] ?? key : key, a); };
// 服务器发来的整句话（报错、小优的固定回答）：先整句找，再按句型找
let shapes;
export function tr(s) {
  if (lang !== 'en' || typeof s !== 'string') return s; if (has(s)) return EN[s];
  shapes ||= Object.keys(EN).filter(k => /\{\d\}/.test(k) && (k.match(/[\u4e00-\u9fff]/g) || []).length > 1).sort((a, b) => b.length - a.length).map(k => [new RegExp('^' + k.split(/\{\d\}/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('([\\s\\S]+?)') + '$'), EN[k]]);
  for (const [re, en] of shapes) { const m = s.match(re); if (m) return fill(en, m.slice(1).map(x => x.split('、').map(tr).join(', '))); }
  return s;
}
