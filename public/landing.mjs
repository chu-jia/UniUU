// 首页：往下滚，就是沿着山谷往前走
import { h, calm, glide, burst, burstAt } from './fx.mjs';
import { exact } from './i18n.mjs';
import { treeIcon } from './paint.mjs';
import { spirit, youyou } from './elf.mjs';
import { STAGES } from './core.mjs';

const lerp = (a, b, t) => a + (b - a) * t;

export function landing(app, scene, form, langBtn) {
  const letters = [[0, 200], [213, 155], [381, 56], [450, 191], [655, 194]].map(([x, w], i) => h('span', { style: `--i:${i};--x:${x};--w:${w}` }, h('b')));
  const word = h('h1.word', { 'aria-label': 'UniUU 有你优优' }, letters);
  letters.forEach(l => l.addEventListener('click', e => { burst(e.clientX, e.clientY, 18); l.animate([{ transform: 'none' }, { transform: 'translateY(-34%) rotate(-10deg)' }, { transform: 'translateY(4%) rotate(3deg)' }, { transform: 'none' }], { duration: 760, easing: 'cubic-bezier(.3,1.5,.5,1)' }); }));

  // 飘在首屏边上的三块小面板，都能碰
  const mini = h('canvas', { 'aria-hidden': 'true' });
  const pick = h('div.pick', {}, ['欠拟合', '过拟合', '正好合适'].map((t, i) => h('button', { type: 'button', onclick: e => { pick.querySelectorAll('button').forEach(b => b.classList.remove('yes', 'no')); e.currentTarget.classList.add(i === 1 ? 'yes' : 'no'); if (i === 1) burstAt(e.currentTarget); } }, t)));
  const floats = [
    h('div.float.f1', { 'data-d': 26 }, h('div.glass', { 'data-tilt': true }, h('p.tag', {}, '课件第 1 页'), h('h3', {}, '什么是过拟合'), h('p', {}, '训练误差 2%，测试误差 21%'))),
    h('div.float.f2', { 'data-d': -34 }, h('div.glass', { 'data-tilt': true }, h('p', {}, '这是哪一种情况？'), pick)),
    h('div.float.f3', { 'data-d': 44 }, h('div.glass', { 'data-tilt': true }, mini, h('p.big', {}, '17:32'), h('p', {}, '这棵树快长成了'))),
  ];

  // 拖动对比：左边课件，右边讲解
  const cmp = h('div.compare', { 'data-tilt': true },
    h('div.side.raw', {}, h('p.tag', {}, '老师的课件，第 4 页'), h('h3', {}, 'K 折交叉验证'), h('ul', {}, ['把数据分成 K 份', '每次用 1 份验证，K-1 份训练', '重复 K 次，取误差的平均值'].map(t => h('li', {}, t)))),
    h('div.side.told', {}, h('p.tag', {}, 'UniUU 的讲解'), h('h3', {}, '轮流当考题'), h('p', {}, '每次留一份当考题，其余的拿来练习，一直换到每一份都考过一次。最后看平均分，就不会只靠某一次的运气。'), h('p.key', {}, '别搞错：不是挑考得最好的那一次。')),
    h('input', { type: 'range', min: 0, max: 100, value: 100, 'aria-label': '拖动，对比课件和讲解', oninput: e => cmp.style.setProperty('--cut', `${e.target.value}%`) }), h('i.bar', { 'aria-hidden': 'true' }));

  // 第一次看到时，讲解自动盖过课件；之后可以自己拖
  const range = cmp.querySelector('input'); let touched = false; range.addEventListener('pointerdown', () => { touched = true; }); range.addEventListener('keydown', () => { touched = true; });
  const cut = v => { range.value = v; cmp.style.setProperty('--cut', `${v}%`); };
  const sweep = () => { if (calm.matches) return cut(4); const t0 = performance.now() + 1500; const go = t => { if (touched || !cmp.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0) / 1700)); cut(100 - 96 * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); };

  // 换个讲法
  const says = { 做饭: '只在自家厨房练番茄炒蛋，记住的是旧锅的脾气。换个厨房，蛋就糊了。', 运动: '只和同一个对手打球，背下了他的每个习惯。换个人，全都接不到。', 日常安排: '照着上周的天气安排这周的每一天。天一变，计划全乱。' };
  const story = h('p', { 'aria-live': 'polite' }, says.做饭), face = h('div.story', { 'data-tilt': true }, h('p.tag', {}, '过拟合，就像'), story);
  const worlds = h('div.chips', {}, Object.keys(says).map((k, i) => h('button', { type: 'button', 'aria-pressed': String(!i), onclick: e => { worlds.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); const set = () => { story.textContent = exact(says[k]); }; if (calm.matches) return set(); face.animate([{ transform: 'perspective(900px) rotateY(0)' }, { transform: 'perspective(900px) rotateY(90deg)' }], { duration: 190, easing: 'ease-in' }).onfinish = () => { set(); face.animate([{ transform: 'perspective(900px) rotateY(-90deg)' }, { transform: 'perspective(900px) rotateY(0)' }], { duration: 420, easing: 'cubic-bezier(.2,1.4,.4,1)' }); }; } }, k)));

  // 精灵的四个形态
  const forms = STAGES.map((_, i) => spirit(i, 'hero')), stage = h('div.forms', {}, forms), about = h('p', { 'aria-live': 'polite' });
  const lines = ['刚加入一门课，它还在打盹。', '学了一点点，长出耳朵和小翅膀。', '学到一半，它会飞了。', '整门课学完，它成为山谷的守护者。'];
  const steps = h('div.chips', {}, STAGES.map((n, i) => h('button', { type: 'button', onclick: e => { form4(i); if (e.isTrusted) burstAt(stage); } }, n.split(' · ')[1])));
  const form4 = i => { forms.forEach((f, k) => f.classList.toggle('on', k === i)); steps.childNodes.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); about.replaceChildren(h('b', {}, STAGES[i]), h('br'), exact(lines[i])); }; form4(0);

  const thanks = h('button', { type: 'button', onclick: e => { const b = e.currentTarget; b.textContent = exact('小树苗送出去了'); b.disabled = true; burstAt(b); scene?.bloom(innerWidth * .5, innerHeight * .8, 9); } }, '有帮助，送一棵小树苗');

  // 按住种树
  const big = h('canvas', { 'aria-hidden': 'true' }); let grow = 0, held = false, prev = 0, seed = 1603;
  const holdText = h('span', {}, '按住，种一棵树');
  const step = t => { if (!big.isConnected) return; const dt = Math.min(50, t - prev); prev = t; const was = grow; grow = held ? Math.min(1, grow + dt / 2600) : Math.max(0, grow - dt / 900); if (Math.floor(was * 60) !== Math.floor(grow * 60) || (was && !grow)) treeIcon(big, seed, grow, true); hold.style.setProperty('--p', grow); if (grow >= 1) { held = false; burstAt(big); scene?.bloom(innerWidth * .32, innerHeight * .82, 12); holdText.textContent = exact('再种一棵'); done = true; return; } if (held || grow > 0) requestAnimationFrame(step); };
  let done = false;
  const press = e => { if (e.type === 'keydown' && (e.repeat || ![' ', 'Enter'].includes(e.key))) return; e.preventDefault(); if (done) { done = false; grow = 0; seed = 1600 + (seed + 1) % 8; } if (calm.matches) { grow = 1; done = true; treeIcon(big, seed, 1); return; } if (held) return; held = true; prev = performance.now(); requestAnimationFrame(step); };
  const lift = () => { held = false; };
  const hold = h('button.hold', { type: 'button', onpointerdown: press, onpointerup: lift, onpointerleave: lift, onpointercancel: lift, onkeydown: press, onkeyup: lift, onblur: lift, oncontextmenu: e => e.preventDefault() }, holdText);

  const stop = (id, cls, ...kids) => h('section.stop' + cls, { id }, h('div.in', {}, kids));
  const say = (t, p) => h('div.say', {}, h('h2', {}, exact(t).split(/(?<=[，？])/).map(x => h('span.nb', {}, x))), h('p', {}, p));
  const enter = () => document.getElementById('begin').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
  const stops = [
    h('section.stop.hero', { id: 'top' }, h('div.logo', {}, h('span.mark', { role: 'img', 'aria-label': 'UniUU' }, h('i'))), langBtn, floats, h('div.float.mascot', { 'data-d': -20 }, youyou()), h('div.mid', {}, word, h('p.lead', {}, '有你优优。从第一节课，陪你走到期末。'), h('button.light', { type: 'button', onclick: enter }, '开始走'), h('p.hint', {}, '往下滚动，或者点一点草地'))),
    stop('explain', '', say('老师的课件，走着走着就懂了', '上传 PDF 或 PPT，每一页都换成听得懂的话，并且标出依据在第几页。'), cmp),
    stop('story', '.flip', say('没听懂，就换个讲法', '选一个你熟悉的世界，同一个知识点会变成那里的故事。最后再用要点卡收住。'), h('div', {}, face, worlds)),
    stop('grow', '', say('每一门课，养大一只小精灵', '你学得越多，它长得越大。平时它们在草丛里玩耍、躲猫猫，叫一声就会站成一排。'), h('div.evo', {}, stage, h('div.glass', {}, about, steps))),
    stop('mates', '.flip', say('不好意思问？匿名就好', '同一门课的人在同一片山谷里。你帮到了谁，谁就送你一棵小树苗。'), h('div.talk', {}, h('p.b1', {}, h('small', {}, '匿名提问者'), 'K 折做完以后，最后到底用哪个模型？'), h('p.b2', {}, h('small', {}, '同课同学'), '选好参数以后，用全部训练数据重新训练一次，用那个。'), thanks)),
    stop('forest', '', say('学习的时间，会长成一片树林', '每学满 25 分钟，山谷里就多一棵真正属于你的树。每一棵都不一样，同学可以来参观。'), h('div.grow', {}, big, hold)),
    h('section.stop.gatein', { id: 'begin' }, h('div.sheet', {}, form)),
  ];
  const walk = h('main.walk', {}, stops);
  const names = [['explain', '讲解'], ['story', '故事'], ['grow', '精灵'], ['mates', '同学'], ['forest', '树林'], ['begin', '开始']];
  const nav = h('nav.pill', { 'aria-label': '首页各部分' }, names.map(([id, t]) => h('a', { href: '#' + id, onclick: e => { e.preventDefault(); document.getElementById(id).scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); } }, t)));
  app.replaceChildren(walk, nav);
  const home = glide(nav, 'a', a => a.classList.contains('on'));

  // 滚动 → 镜头前进；鼠标 → 字母和面板轻轻避让
  const mouse = { x: 0, y: 0 }, ease = { x: 0, y: 0 }; let raf = 0, here = '';
  const scrolls = () => { const max = document.documentElement.scrollHeight - innerHeight; scene?.walk(max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0); const s = stops.findLast(x => x.getBoundingClientRect().top < innerHeight * .55); if (s && s.id !== here) { here = s.id; nav.querySelectorAll('a').forEach((a, i) => a.classList.toggle('on', names[i][0] === here)); home(); } };
  const move = e => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; if (e.pointerType === 'touch') return; letters.forEach(l => { const b = l.getBoundingClientRect(), dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 2, k = Math.max(0, 1 - Math.hypot(dx, dy) / 300); l.firstChild.style.transform = k ? `translateY(${-k * 46}px) rotate(${dx * -.045 * k}deg) scale(${1 + k * .1})` : ''; }); };
  const drift = () => { raf = requestAnimationFrame(drift); ease.x = lerp(ease.x, mouse.x, .06); ease.y = lerp(ease.y, mouse.y, .06); if (scrollY < innerHeight * 1.2) floats.forEach(f => { f.style.transform = `translate(${ease.x * f.dataset.d * 2}px, ${ease.y * f.dataset.d * 1.6 - scrollY * (Math.abs(f.dataset.d) / 90)}px)`; }); };
  const tap = e => { if (!e.target.closest('button, a, input, select, .glass, .compare, .story, .talk, .sheet, .word span')) scene?.bloom(e.clientX, e.clientY); };
  addEventListener('scroll', scrolls, { passive: true }); addEventListener('pointermove', move, { passive: true }); walk.addEventListener('click', tap);
  if (!calm.matches) raf = requestAnimationFrame(drift);
  const seen = new IntersectionObserver(es => es.forEach(x => { if (!x.isIntersecting || x.target.classList.contains('seen')) return; x.target.classList.add('seen'); if (x.target.id === 'explain') sweep(); }), { threshold: .28 }); stops.forEach(s => seen.observe(s));
  const draw = () => { treeIcon(mini, 1604, .72, true); treeIcon(big, seed, grow, true); };
  draw(); scrollTo(0, 0); scrolls();
  return { draw, end() { removeEventListener('scroll', scrolls); removeEventListener('pointermove', move); cancelAnimationFrame(raf); seen.disconnect(); } };
}
