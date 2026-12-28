import { api, connect, session, demo } from './api.mjs';
import { L, tr, exact, lang, setLang } from './i18n.mjs';
import { treeIcon, hash } from './paint.mjs';
import { h, calm, glide, burstAt, shake } from './fx.mjs';
import { createScene } from './scene.mjs';
import { landing } from './landing.mjs';
import { spirit, createHelper } from './elf.mjs';
import { logoMenu } from './menu.mjs';
import { STAGES } from './core.mjs';
import { SCHOOLS, terms, OTHER } from './lists.mjs';
import { readSlides, readPhoto, openPdf, pdfStore } from './files.mjs';

// ---------- 小工具 ----------
const app = document.getElementById('app');
const scene = createScene(document.getElementById('valley'), { calm: calm.matches });
let toastTimer;
const toast = m => { const t = document.getElementById('toast'); t.textContent = tr(m); clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.textContent = ''; }, 4200); };
// 按钮工作时显示「正在…」，失败时把原因告诉用户
const busy = (label, fn) => async e => {
  e.preventDefault?.();
  const b = e.submitter || e.currentTarget, old = [...b.childNodes];
  if (b.disabled) return;
  b.disabled = true; if (label) b.replaceChildren(exact(label));
  try { await fn(e); } catch (err) { onError(err); } finally { if (b.isConnected) { b.disabled = false; if (label) b.replaceChildren(...old); } }
};
const onError = err => { console.warn(err); if (err.code === 'AUTH') { session.clear(); me = null; route(); } else toast(err.message || '出错了，请再试一次。'); };
const field = (label, props = {}, tag = 'input') => h('label', {}, label, h(tag, props));
const values = f => Object.fromEntries(new FormData(f));
const go = p => { if (location.hash === '#' + p) route(); else location.hash = p; };
const when = t => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? exact('刚刚') : m < 60 ? L`${m} 分钟前` : m < 1440 ? L`${Math.floor(m / 60)} 小时前` : new Date(t).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-GB'); };

function modal(title, build) {
  const d = h('dialog', { onclose: () => d.remove() }), close = () => d.close();
  d.append(h('div', {}, h('div.row.split', {}, h('h2', {}, title), h('button.quiet', { type: 'button', onclick: close }, '关闭')), build(close)));
  document.body.append(d); d.showModal();
}
const confirmBox = (title, body, label, fn) => modal(title, close => h('div', {}, h('p', {}, body), h('p', {}, '\u00a0'), h('button.main', { onclick: busy('正在处理', async () => { await fn(); close(); }) }, label)));

// ---------- 计时 ----------
let me = null, tick = null, clock = { base: 0, at: 0, running: false, need: 1 };
const elapsed = () => Math.min(clock.need, clock.base + (clock.running ? Date.now() - clock.at : 0));
function setClock(t) {
  clock = { base: t.ms, at: Date.now(), running: t.running, need: t.need };
  me.trees = t.trees;
  paintTimer();
  clearInterval(tick);
  if (t.running) tick = setInterval(() => { paintTimer(); if (elapsed() >= clock.need) { clearInterval(tick); api('timer.get').then(afterTimer).catch(onError); } }, 1000);
}
function afterTimer(t) { setClock(t); if (t.grew) grewBox(); }
function paintTimer() {
  const b = document.querySelector('.timer'); if (!b) return;
  const ms = elapsed(), left = Math.ceil((clock.need - ms) / 1000);
  b.classList.toggle('on', clock.running);
  b.querySelector('.num').textContent = clock.running || ms > 0 ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}` : exact('计时');
  b.setAttribute('aria-label', exact(clock.running ? '暂停计时' : ms > 0 ? '继续计时' : '开始计时，学满 25 分钟得 1 棵树'));
  const step = Math.floor(ms / clock.need * 60); if (b.dataset.step !== `${me.trees}/${step}`) { b.dataset.step = `${me.trees}/${step}`; treeIcon(b.querySelector('canvas'), hash(`${me.id}:t${me.trees}`), ms / clock.need, true); }
}
const toggleTimer = busy(null, async () => { const t = await api(clock.running ? 'timer.pause' : 'timer.start'); afterTimer(t); if (!t.grew) toast(t.running ? '开始计时，学满 25 分钟得 1 棵树。' : '已暂停，进度会保留。'); });
function grewBox() {
  scene?.forest(me, me.trees - 1);
  modal('一棵树长成了', close => {
    const c = h('canvas', { style: 'width:100%;height:300px', 'aria-hidden': 'true' }), seed = hash(`${me.id}:t${me.trees - 1}`), t0 = performance.now();
    const paint = t => { const k = calm.matches ? 1 : Math.min(1, (t - t0) / 1900); treeIcon(c, seed, k); if (k < 1 && c.isConnected) requestAnimationFrame(paint); else burstAt(c); };
    requestAnimationFrame(paint);
    return h('div', {}, c, h('p', {}, L`你学满了 25 分钟，山谷里现在有 ${me.trees} 棵你的树。还要继续学吗？`), h('p', {}, '\u00a0'), h('div.row', {},
      h('button.main', { onclick: busy('正在开始', async () => { afterTimer(await api('timer.start')); close(); }) }, '再种一棵'),
      h('button', { onclick: () => { close(); if (/^#?(home|forest)?$/.test(location.hash)) route(); } }, '休息一下')));
  });
}

// ---------- 外壳 ----------
// kind：不填是白纸页，'open' 是直接浮在山谷上，'read' 是安静的学习页
const useLang = l => { setLang(l); head = null; helper?.remove(); helper = null; route(); };
const menu = (logo, member) => logoMenu({ logo, member, demo, api, toast, onError, onLang: useLang });
const langBtn = () => h('button.lang', { type: 'button', lang: lang === 'zh' ? 'en' : 'zh-CN', onclick: () => useLang(lang === 'zh' ? 'en' : 'zh') }, lang === 'zh' ? 'English' : '中文版');
let helper = null, head = null, slideNav = null, leaveLanding = null;
function shell(current, body, kind) {
  leaveLanding?.(); leaveLanding = null;
  if (!head) {
    const nav = h('nav.pill', { 'aria-label': '主导航' }, [['home', '课程'], ['wrong', '错题本'], ['forest', '树林'], ['me', '我']].map(([p, t]) => h('a', { href: '#' + p }, t)));
    const timer = h('button.timer', { onclick: toggleTimer }, h('canvas', { 'aria-hidden': 'true' }), h('span.num', {}, '计时'));
    head = [demo ? h('div.demo', {}, '预览版：数据只存在你的浏览器里，没有接 AI，请用示例课体验。') : '', h('header.top', {}, menu(h('a.brand', { href: '#home', 'aria-label': 'UniUU 首页' }, h('span.mark', {}, h('i'))), true), nav, h('div.side-tools', {}, timer))];
    slideNav = glide(nav, 'a', a => a.hasAttribute('aria-current')); head.nav = nav;
  }
  if (!helper) { helper = createHelper({ api, onError, demo, where: () => { const m = location.hash.match(/^#lesson-(.+)$/); return m ? { lid: m[1], page: view.page } : {}; } }); document.body.append(helper); }
  scene?.elves(null);
  head.nav.querySelectorAll('a').forEach(a => { if (a.hash === '#' + current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.body.classList.toggle('reading', kind === 'read'); scene?.show(kind !== 'read');
  const main = kind === 'read' ? h('main.wide', {}, body) : kind === 'open' ? h('main.open', {}, body) : h('main.page', {}, h('div.sheet', {}, body));
  if (head[1].isConnected) app.lastChild.replaceWith(main); else app.replaceChildren(...head, main);
  if (kind !== 'open' || current !== 'forest') { scene?.stay('home'); scene?.hover(null); document.querySelector('.tip')?.remove(); }
  slideNav(); paintTimer();
}

function gate() {
  head = null; helper?.remove(); helper = null; scene?.elves(null); document.body.classList.remove('reading'); scene?.show(true); leaveLanding?.();
  const f = h('form', { onsubmit: busy('正在进入', async e => {
    const v = values(e.target);
    session.set((await api('signup', { nick: v.nick, publicForest: v.see === 'all' })).token);
    me = await api('me'); await api('course.sample'); setClock(me.timer); scene?.forest(me); history.replaceState(null, '', '#home'); scrollTo(0, 0); route();
  }) },
  h('h2', { style: 'font-size:38px' }, '走进你的山谷'),
  field('昵称（同学会看到，不要用真名）', { name: 'nick', id: 'nick', required: true, maxLength: 16, autocomplete: 'off', placeholder: '例如：熬夜的小林' }),
  field('谁能参观你的树林', { name: 'see', id: 'see' }, 'select'),
  h('button.main', {}, '进入 UniUU'), demo ? h('p.soft', {}, '这是预览版，数据只存在你的浏览器里。') : null);
  f.elements.see.append(h('option', { value: 'all' }, '所有人：只显示昵称和树的数量'), h('option', { value: 'me' }, '只有我自己'));
  const l = landing(app, scene, f, langBtn(), menu(h('span.mark', { role: 'img', 'aria-label': 'UniUU' }, h('i')), false)); leaveLanding = l.end; redraw = l.draw;
}

// ---------- 课程 ----------
const summary = c => `${exact(STAGES[c.stage].slice(0, 3))} ${Math.round(c.progress * 100)}%${c.wrong ? L`，${c.wrong} 道错题` : ''}${c.exam ? L`，${daysTo(c.exam)}` : ''}`;
let lined = false;
async function home() {
  const [cs, fresh] = await Promise.all([api('courses'), api('me')]);
  me = fresh; scene?.forest(me);
  const greet = h('div', {}, h('h1', {}, L`${me.nick}，今天学哪门课？`), h('p.count', {}, me.trees + me.saplings ? h('a', { href: '#forest' }, L`山谷里有你的 ${me.trees} 棵树，${me.saplings} 棵小树苗`) : '山谷还空着。点右上角的「计时」，学满 25 分钟就长出第一棵树。'));
  // 没有 3D 的设备：小精灵直接站在卡片上
  if (!scene) return shell('home', [greet, h('div.courses', {}, cs.map(c => h('a.course', { href: '#course-' + c.id, 'data-tilt': true }, spirit(c.stage), h('h2', {}, c.name), h('p.soft', {}, L`${school(c.school)}，${c.code}`), h('p', {}, summary(c)))), h('button.course.new', { onclick: newCourse }, '加入一门课'))], 'open');
  const tags = cs.map(c => h('a.nametag', { href: '#course-' + c.id }, h('b', {}, c.name), h('small', {}, summary(c))));
  const call = h('button.light', { type: 'button', onclick: () => gather(!lined) }), hint = h('p.hint', { role: 'status' });
  const layer = h('div.tags', {}, tags);
  const gather = on => { lined = on || calm.matches; scene.line(lined); layer.classList.toggle('on', lined); layer.closest('main')?.classList.toggle('gathered', lined); call.textContent = exact(lined ? '解散，去玩吧' : '集合，选一门课'); call.hidden = calm.matches || !cs.length; hint.textContent = !cs.length ? exact('还没有小精灵。加入一门课，就会来一只。') : lined ? exact('点一只小精灵，进入它的课') : L`${cs.length} 只小精灵正在玩，点一只试试`; };
  shell('home', [greet, layer, h('div.dock', {}, hint, h('div.row', {}, call, h('button', { type: 'button', onclick: newCourse }, '加入一门课')))], 'open');
  const main = app.lastChild; gather(lined);
  scene.elves(cs.map(c => ({ id: c.id, stage: c.stage })), (at, hot) => { main.style.cursor = hot >= 0 ? 'pointer' : ''; at.forEach((p, i) => { tags[i].style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`; tags[i].classList.toggle('hot', i === hot); }); });
  // 直接点一只精灵，就进入它的课；点草地会开花
  main.addEventListener('click', e => { if (e.target.closest('a, button')) return; const i = scene.elfAt(e.clientX, e.clientY); if (i < 0) scene.bloom(e.clientX, e.clientY); else go('course-' + cs[i].id); });
  await evolve(cs);
}
// 精灵长大时放一次动画
async function evolve(cs) {
  for (const c of cs.filter(x => x.evolved)) {
    const { from, to } = c.evolved; await api('course.seen', { id: c.id });
    await new Promise(done => modal('它长大了！', close => {
      const old = spirit(from), now = spirit(to, 'hero', STAGES[to]), box = h('div.evolve', {}, old, now);
      setTimeout(() => { box.classList.add('go'); setTimeout(() => burstAt(box), calm.matches ? 0 : 1100); }, 500);
      box.closest?.('dialog'); queueMicrotask(() => document.querySelector('dialog:last-of-type')?.addEventListener('close', done, { once: true }));
      return h('div', {}, box, h('h3', { style: 'text-align:center' }, STAGES[to]), h('p', { style: 'text-align:center' }, L`「${c.name}」已经学了 ${Math.round(c.progress * 100)}%。`, to === 3 ? [' ', '整门课都学完了，它会一直守着你的山谷。'] : ''), h('div.row', { style: 'justify-content:center;margin-top:16px' }, h('button.main', { onclick: close }, '继续')));
    }));
  }
}
const growth = c => h('div.growth', {}, h('ol', { 'aria-label': L`现在是${STAGES[c.stage]}` }, STAGES.map((n, i) => h('li' + (i === c.stage ? '.now' : i < c.stage ? '.past' : ''), {}, spirit(i), h('small', {}, n.split(' · ')[1])))),
  h('div.meter', {}, h('i', { style: `width:${Math.max(2, c.progress * 100)}%` })),
  h('p.soft', {}, L`学了 ${Math.round(c.progress * 100)}%，按一共 ${c.planned} 节课计算。`, c.sample ? null : h('button.quiet', { onclick: () => modal('修改课程安排', close => h('form', { onsubmit: busy('正在保存', async e => { await api('course.update', { id: c.id, ...values(e.target) }); close(); route(); }) }, field('这学期一共几节课', { name: 'planned', id: 'planned2', type: 'number', min: 1, max: 60, value: c.planned, required: true }), field('考试日期（可不填）', { name: 'exam', id: 'exam2', type: 'date', value: c.exam || '' }), h('button.main', {}, '保存'))) }, '修改')));
// 英文界面里，学校只显示原文名
const school = s => (lang === 'zh' ? s : exact(s).replace(/ [\u4e00-\u9fff]+$/, ''));
const daysTo = d => { const [y, m, day] = d.split('-').map(Number), n = Math.round((new Date(y, m - 1, day) - new Date().setHours(0, 0, 0, 0)) / 864e5); return n > 0 ? L`离考试还有 ${n} 天` : n === 0 ? '今天考试' : '考试已结束'; };
function newCourse() {
  modal('加入一门课', close => {
    const langs = name => { const s = h('select', { name, id: name }); s.append(...(lang === 'zh' ? ['中文', 'English', 'Deutsch', 'Français'] : ['English', 'Deutsch', 'Français', '中文']).map(x => h('option', {}, x))); return s; };
    // 下拉选择；列表里没有就选「其他」，自己填
    const choose = (label, name, list) => {
      const own = h('input', { name: name + '2', id: name + '2', hidden: true, maxLength: name === 'term' ? 16 : 40, placeholder: '请填写', 'aria-label': L`填写${label}` });
      const sel = h('select', { name, id: name, required: true, onchange: () => { const o = sel.value === OTHER; own.hidden = !o; own.required = o; if (o) own.focus(); } });
      sel.append(h('option', { value: '' }, '请选择'), ...list.map(x => (x.group ? h('optgroup', { label: x.group }, x.items.map(t => h('option', { value: t }, school(t)))) : h('option', { value: x }, tr(x)))), h('option', { value: OTHER }, '其他，自己填写'));
      return h('div', {}, h('label', {}, label, sel), own);
    };
    return h('form', { onsubmit: busy('正在加入', async e => { const v = values(e.target); if (v.school === OTHER) v.school = v.school2; if (v.term === OTHER) v.term = v.term2; const c = await api('course.create', v); close(); go('course-' + c.id); }) },
      field('课程名', { name: 'name', id: 'cname', required: true, maxLength: 40, placeholder: '例如：数据科学基础' }),
      choose('学校', 'school', SCHOOLS),
      h('div.two', {}, choose('学期', 'term', terms()), field('课程码', { name: 'code', id: 'code', required: true, maxLength: 24, placeholder: '课表上的编号' })),
      h('p.soft', {}, '学校、课程码、学期都相同的人，会进入同一个论坛。'),
      h('div.two', {}, h('label', {}, '用什么语言讲解', langs('explainLang')), h('label', {}, '用什么语言出题', langs('quizLang'))),
      h('div.two', {}, field('这学期一共几节课', { name: 'planned', id: 'planned', type: 'number', min: 1, max: 60, value: 14, required: true }), field('考试日期（可不填）', { name: 'exam', id: 'exam', type: 'date' })),
      h('button.main', {}, '加入课程'));
  });
}
async function course(id) {
  const c = await api('course.get', { id });
  const input = h('input', { type: 'file', accept: '.pdf,.pptx', hidden: true, onchange: () => input.files[0] && upload(input.files[0]) });
  const status = h('p.soft', { role: 'status' }, '支持 PDF 和 PPTX。原文件留在你的设备上，只有文字会用来生成讲解。');
  const pick = h('button.main', { onclick: () => input.click() }, '选择课件');
  const upload = async file => {
    pick.disabled = true;
    try {
      status.textContent = exact('正在读取课件');
      const { pages, pdf } = await readSlides(file, (i, n) => { status.textContent = L`正在读取第 ${i} 页，共 ${n} 页`; });
      const l = await api('lesson.add', { cid: id, title: file.name.replace(/\.\w+$/, '').slice(0, 80), pages });
      if (pdf) await pdfStore.put(l.id, pdf);
      go('lesson-' + l.id);
    } catch (e) { onError(e); status.textContent = tr(e.message); } finally { pick.disabled = false; input.value = ''; }
  };
  const drop = h('div.drop', { ondragover: e => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: e => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]); } },
    h('h2', {}, L`上传第 ${(c.lessons.at(-1)?.no || 0) + 1} 节课的课件`), status, pick, input);
  shell('home', [
    h('div.sitter', {}, spirit(c.stage)),
    h('div', {}, h('h1', {}, c.name), h('p.soft', {}, L`${school(c.school)}，${c.code}，${tr(c.term)}${c.exam ? L`，${daysTo(c.exam)}` : ''}`)),
    growth(c),
    h('div.row', {}, h('a.btn', { href: '#forum-' + id }, c.sample ? '课程论坛' : L`课程论坛（${c.classmates} 位同学）`), c.wrong ? h('a.btn', { href: '#wrong-' + id }, L`先复习 ${c.wrong} 道错题`) : null),
    c.lessons.length ? h('ol.path', {}, c.lessons.map(l => h('li' + (l.quizTotal && l.quizDone === l.quizTotal ? '.done' : ''), {}, h('span.n.num', {}, l.no),
      h('a', { href: '#lesson-' + l.id }, h('h3', {}, l.title), h('p.soft', {}, L`${l.pageCount} 页，${l.quizDone ? L`小测做了 ${l.quizDone} 题，对 ${l.quizRight} 题` : l.explained ? '讲解已生成，小测还没做' : '还没开始'}`)),
      h('div.row', {}, h('a.btn', { href: '#lesson-' + l.id }, l.quizDone ? '继续学' : '开始学'), c.sample ? null : h('button.quiet', { onclick: () => confirmBox('删除这节课？', '讲解、对话、小测和错题会一起删除，不能恢复。', '删除这节课', async () => { await api('lesson.delete', { id: l.id }); await pdfStore.del(l.id); route(); }) }, '删除'))))) : null,
    drop,
    h('div', {}, h('button.quiet', { onclick: () => confirmBox('退出这门课？', '这门课的课件、讲解和错题会删除，不能恢复。你在论坛发的内容会保留。', '退出课程', async () => { await api('course.delete', { id }); for (const l of c.lessons) await pdfStore.del(l.id); go('home'); }) }, '退出这门课')),
  ]);
  await evolve([c]);
}

// ---------- 一节课 ----------
const view = { id: null, page: 1, tab: 'explain', draft: '' };
async function lesson(id) {
  const fresh = view.id !== id; if (fresh) Object.assign(view, { id, page: 1, tab: 'explain', draft: '', photo: null });
  let l = await api('lesson.get', { id });
  const file = await pdfStore.get(id);
  let doc = null;
  if (file) try { doc = await openPdf(file); } catch { /* 打不开就显示文字 */ }
  if (view.id !== id) return;

  const slide = h('div.slide', { tabIndex: 0, 'aria-label': '课件' }), count = h('span.num.soft', {});
  let job = 0;
  const showPage = async n => {
    view.page = Math.max(1, Math.min(l.pages.length, n)); count.textContent = `${view.page} / ${l.pages.length}`;
    const mine = ++job, textual = h('div.pre', {}, l.pages[view.page - 1].text || '这一页没有文字');
    if (!doc) { slide.replaceChildren(textual); slide.scrollTop = 0; return; }
    try {
      const p = await doc.getPage(view.page), w = slide.clientWidth || 600, v = p.getViewport({ scale: 1 }), c = h('canvas');
      const vp = p.getViewport({ scale: Math.min(3, w / v.width * Math.min(2, devicePixelRatio || 1)) });
      c.width = vp.width; c.height = vp.height;
      await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      if (mine === job) { slide.replaceChildren(c); slide.scrollTop = 0; }
    } catch { if (mine === job) slide.replaceChildren(textual); }
  };
  const narrow = matchMedia('(max-width: 860px)');
  const jump = n => { if (narrow.matches) { view.tab = 'deck'; paint(); scrollTo(0, 0); } showPage(n); };
  const pg = n => h('button.pg', { onclick: () => jump(n), 'aria-label': L`看课件第 ${n} 页` }, L`第 ${n} 页`);
  const deck = h('div.deck', {}, slide, h('div.pager', {}, h('button', { onclick: () => showPage(view.page - 1) }, '上一页'), count, h('button', { onclick: () => showPage(view.page + 1) }, '下一页')),
    h('button.quiet', { onclick: () => askClassmates() }, '这一页没懂，问同课同学'));
  const askClassmates = (title = '') => postBox(l.cid, { lesson: l.title, page: view.page, title });

  const explain = () => {
    if (!l.points) return [h('h2', {}, '先生成这节课的讲解'), h('p', {}, L`会从 ${l.pages.length} 页课件里找出重点，每条都标出页码，大约需要半分钟。`),
      h('div', {}, h('button.main', { onclick: busy('正在读课件', async () => { l = await api('lesson.explain', { id }); if (view.id === id) paint(); }) }, '生成讲解'))];
    return [l.points.map((p, i) => h('section.point', {}, h('div.row.split', {}, h('h2', {}, p.title), pg(p.page)), h('p.pre', {}, p.body), h('p', {}, h('b', {}, '记住：'), p.key), h('p', {}, h('b', {}, '别搞错：'), p.trap),
      h('div', {}, h('button', { onclick: () => storyBox(i) }, '没听懂，换成故事')), l.story?.point === p.title ? storyView() : null)),
    h('p.soft', {}, l.sample ? '示例内容由人工编写。' : '讲解由 AI 生成，可能有错，请对照课件页码。')];
  };
  const storyView = () => h('div.keycard', { id: 'story' }, h('h3', {}, L`用「${l.story.world}」来打比方`), h('p.pre', {}, l.story.story), h('h3', {}, '要点卡'), h('ul', {}, l.story.card.map(x => h('li', {}, x))), h('p', {}, h('b', {}, '别搞错：'), l.story.trap),
    l.story.checked ? null : h('p.soft', {}, '故事可能没有讲到全部要点，请以要点卡为准。'), h('div', {}, h('button', { onclick: () => { view.tab = 'quiz'; paint(); } }, '做小测，看看懂了没有')));
  const storyBox = i => modal('用什么来打比方？', close => {
    const make = w => busy('正在写故事', async () => { l = await api('lesson.story', { id, point: i, world: w }); close(); if (view.id === id) { paint(); document.getElementById('story')?.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); } });
    if (demo && l.sample) return h('div', {}, h('p', {}, '预览版只有一个写好的故事：用「做饭」讲过拟合。'), h('p', {}, '\u00a0'), h('button.main', { onclick: make('做饭') }, '看这个故事'));
    return h('div.row', {}, ['做饭', '运动', '自然', '机器', '日常安排'].map(w => h('button', { onclick: make(w) }, w)));
  });

  const chat = () => {
    const box = h('textarea', { id: 'ask', placeholder: '哪里没懂？可以直接问，也可以附一张题目照片。', value: view.draft, maxLength: 2000, 'aria-label': '你的问题', oninput: () => { view.draft = box.value; } });
    const ph = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { try { if (ph.files[0]) { view.photo = await readPhoto(ph.files[0]); paint(); } } catch (e) { onError(e); } } });
    const send = (q, full) => busy('正在想', async () => {
      const photo = view.photo;
      l = await api('lesson.ask', { id, q, page: view.page, image: photo, full });
      view.draft = ''; view.lastPhoto = photo && !full ? { data: photo, q } : null; view.photo = null; if (view.id === id) paint();
    });
    const last = l.chat.at(-1);
    return [
      l.chat.length === 0 && l.faq.length ? h('div.opts', {}, h('p.soft', {}, '可以先试试这几个问题：'), l.faq.map(q => h('button', { onclick: send(q) }, q))) : null,
      l.chat.map(m => h('div.msg', {}, h('p.q.pre', {}, m.photo ? '（附照片）' : '', m.q), h('p.pre', {}, m.a), m.pages.length ? h('div.row', {}, h('span.soft', {}, '依据：'), m.pages.map(pg)) : null)),
      last?.hint && view.lastPhoto ? h('div', {}, h('button', { onclick: e => { view.photo = view.lastPhoto.data; return send(view.lastPhoto.q, true)(e); } }, '我想过了，看完整答案')) : null,
      last ? h('div', {}, h('button.quiet', { onclick: () => askClassmates(exact(last.q).slice(0, 80)) }, '还是不懂，问同课同学')) : null,
      h('form', { onsubmit: e => send(box.value)(e) }, box, view.photo ? h('div.row', {}, h('img', { src: view.photo, alt: '要提问的照片', style: 'max-height:110px;max-width:180px' }), h('button.quiet', { type: 'button', onclick: () => { view.photo = null; paint(); } }, '去掉照片')) : null,
        h('div.row', {}, h('button.main', {}, '提问'), h('button', { type: 'button', onclick: () => ph.click() }, '拍照或选图'), ph), h('p.soft', {}, '附照片时会先给提示，你想过以后再看完整答案。')),
    ];
  };

  const quiz = () => {
    const make = again => busy('正在出题', async () => { l = await api('quiz.make', { id, again }); if (view.id === id) paint(); });
    if (!l.quiz.length) return [h('h2', {}, '5 道小测，检查这节课'), h('p', {}, '题目根据这份课件生成，每题都标页码。做错的会进错题本。'), h('div', {}, h('button.main', { onclick: make(false) }, '开始小测'))];
    const done = l.quiz.filter(q => q.done).length, right = l.quiz.filter(q => q.done && q.done.choice === q.done.answer).length;
    return [
      l.quiz.map((q, i) => h('section.question', {}, h('div.row.split', {}, h('span.soft', {}, L`第 ${i + 1} 题，${q.level}`), pg(q.page)), h('h3.pre', {}, q.q),
        choices(q, async k => { l = await api('quiz.answer', { id, qid: q.id, choice: k }); if (view.id === id) { const y = scrollY; pane.classList.add('still'); paint(); scrollTo(0, y); react(pane.querySelectorAll('.question')[i]); } if (l.quiz.every(x => x.done)) { const c = await api('course.get', { id: l.cid }); setTimeout(() => evolve([c]).catch(onError), 1400); } }),
        q.done ? h('p.pre', {}, h('b', {}, q.done.choice === q.done.answer ? '答对了。' : '答错了，已放进错题本。'), q.done.why) : null,
        q.reported ? h('p.soft', {}, '已报错，这题不计入错题本。') : h('div', {}, h('button.quiet', { onclick: () => reportQ(q) }, '这题有错')))),
      done === l.quiz.length ? h('div.keycard', {}, h('h2', {}, L`做完了，${l.quiz.length} 题对 ${right} 题`), h('p', {}, right === l.quiz.length ? '这节课掌握得很好。' : '错题会在下一节课前提醒你复习。'), h('div.row', {}, right < l.quiz.length ? h('a.btn', { href: '#wrong-' + l.cid }, '现在复习错题') : null, l.sample && demo ? null : h('button', { onclick: make(true) }, '再出 5 道'), h('a.btn', { href: '#course-' + l.cid }, '回到课程'))) : null,
    ];
  };
  const reportQ = q => modal('这题哪里有错？', close => h('form', { onsubmit: busy('正在提交', async e => { l = await api('quiz.report', { id, qid: q.id, why: values(e.target).why }); close(); paint(); toast('已报错，这题不计入错题本。'); }) }, field('说明（可不填）', { name: 'why', maxLength: 200 }, 'textarea'), h('button.main', {}, '提交报错')));

  const pane = h('div.pane', { role: 'tabpanel' }), tabs = h('div.tabs', { role: 'tablist' }), names = [['deck', '课件'], ['explain', '讲解'], ['ask', '提问'], ['quiz', '小测']];
  tabs.append(...names.map(([k, n]) => h('button' + (k === 'deck' ? '.deck-tab' : ''), { role: 'tab', 'data-k': k, onclick: () => { view.tab = k; paint(); if (k === 'deck') showPage(view.page); } }, n)));
  const slideTab = glide(tabs, 'button', b => b.getAttribute('aria-selected') === 'true');
  function paint() {
    const t = view.tab === 'deck' && !narrow.matches ? 'explain' : view.tab;
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.k === t))); slideTab();
    deck.classList.toggle('off', t !== 'deck');
    pane.replaceChildren(...(t === 'deck' ? [] : t === 'ask' ? chat() : t === 'quiz' ? quiz() : explain()).flat(9).filter(Boolean));
  }
  shell('home', [h('div', {}, h('a.soft', { href: '#course-' + l.cid }, '回到课程'), h('h2', {}, L`第 ${l.no} 节　${l.title}`)), h('div.study', {}, deck, h('div', { style: 'grid-row:1;grid-column:2' }, tabs, pane))], 'read');
  scene?.show(false);
  paint(); showPage(view.page); if (fresh) scrollTo(0, 0);
  redraw = () => { paint(); showPage(view.page); };
}
// 答对撒花瓣，答错摇一摇
const react = box => { const bad = box?.querySelector('.opts .wrong'); if (bad) shake(bad); else burstAt(box?.querySelector('.opts .right')); };
const choices = (q, pick, state = q.done) => h('div.opts', {}, q.options.map((o, k) => h('button' + (state ? (k === state.answer ? '.right' : k === state.choice ? '.wrong' : '') : ''), { disabled: !!state, onclick: busy(null, () => pick(k)) }, o, state && k === state.answer ? '（正确答案）' : '')));

// ---------- 错题本 ----------
async function wrong(cid) {
  const list = await api('wrong.list', { cid });
  const groups = {}; for (const w of list) (groups[L`${w.course}：${w.topic}`] ||= []).push(w);
  const item = w => {
    const box = h('section.question', {});
    const draw = res => box.replaceChildren(...[h('div.row.split', {}, h('a.soft', { href: '#lesson-' + w.lid, onclick: () => { Object.assign(view, { id: w.lid, page: w.page, tab: 'explain', draft: '', photo: null }); } }, L`第 ${w.lesson} 节，课件第 ${w.page} 页`), h('span.soft', {}, L`错过 ${w.fails} 次`)), h('h3.pre', {}, w.q),
      choices(w, async k => { const r = await api('wrong.answer', { key: w.key, choice: k }); if (!r.right) w.fails++; draw({ ...r, choice: k }); react(box); }, res),
      res ? h('p.pre', {}, h('b', {}, res.right ? '答对了，已移出错题本。' : '还没掌握，留在错题本里。'), res.why) : null].filter(Boolean));
    draw(null); return box;
  };
  shell('wrong', [h('h1', {}, '错题本'), list.length ? h('p', {}, L`${list.length} 道题待复习，按知识点排好了。答对就会移出。`) : h('p', {}, '现在没有错题。做完小测，答错的题会出现在这里。'),
    Object.entries(groups).map(([t, ws]) => h('div', {}, h('h2', {}, t), h('p', {}, ''), ws.map(item)))]);
}

// ---------- 论坛 ----------
const byline = x => [x.forest ? h('a', { href: '#forest-' + x.forest }, x.name) : x.name, x.mine ? '（我）' : ''];
function postBox(cid, from = {}) {
  modal('问同课同学', close => h('form', { onsubmit: busy('正在发布', async e => {
    const v = values(e.target);
    const p = await api('forum.post', { cid, title: v.title, body: v.body, anon: !!v.anon, lesson: from.lesson, page: from.page });
    close(); toast('问题已发布。'); go('post-' + p.id);
  }) },
  from.page ? h('p.soft', {}, L`会附上位置：${from.lesson}，第 ${from.page} 页`) : null,
  field('问题', { name: 'title', id: 'ptitle', required: true, maxLength: 80, value: from.title || '', placeholder: '一句话说清楚哪里不懂' }),
  field('补充说明（可不填）', { name: 'body', id: 'pbody', maxLength: 3000 }, 'textarea'),
  h('label.tick', {}, h('input', { type: 'checkbox', name: 'anon', id: 'panon', checked: true }), '匿名提问'),
  h('p.soft', {}, '匿名时同学看不到你是谁。网站后台仍有记录，用来处理举报。'),
  h('button.main', {}, '发布问题')));
}
async function forum(cid) {
  const [c, ps] = await Promise.all([api('course.get', { id: cid }), api('forum.list', { cid })]);
  shell('home', [h('div', {}, h('a.soft', { href: '#course-' + cid }, '回到课程'), h('div.row.split', {}, h('h1', {}, L`${c.name}论坛`), h('button.main', { onclick: () => postBox(cid) }, '提一个问题'))),
    ps.length ? h('ul.thread', {}, ps.map(p => h('li', {}, h('h3', {}, h('a', { href: '#post-' + p.id }, p.title)), h('p.soft', {}, byline(p), L`，${when(p.at)}${p.page ? L`，${p.lesson} 第 ${p.page} 页` : ''}`), h('p.soft', {}, p.replies ? L`${p.replies} 个回答` : '还没有回答，来帮个忙吧', p.solved ? h('span.good', {}, '　已解决') : '')))) : h('p', {}, '还没有人提问。你可以问第一个问题，匿名也行。')]);
}
async function post(id) {
  const p = await api('forum.get', { id });
  const tools = (kind, x) => h('div.row', {}, x.mine ? h('button.quiet', { onclick: () => confirmBox('删除这条内容？', kind === 'post' ? '问题和下面的回答会一起删除，不能恢复。' : '删除后不能恢复。', '删除', async () => { await api('forum.remove', { kind, id: x.id }); if (kind === 'post') history.back(); else route(); }) }, '删除') : [
    h('button.quiet', { onclick: () => modal('举报这条内容', close => h('form', { onsubmit: busy('正在提交', async e => { await api('forum.report', { kind, id: x.id, why: values(e.target).why }); close(); toast('已收到举报。'); }) }, field('原因', { name: 'why', maxLength: 200, required: true }, 'textarea'), h('button.main', {}, '提交举报'))) }, '举报'),
    h('button.quiet', { onclick: () => confirmBox('屏蔽这位同学？', x.forest === null && x.name.startsWith('匿名') ? '你不会再看到对方的匿名内容，对方不会收到通知。' : '你不会再看到对方发的内容，对方不会收到通知。', '屏蔽', async () => { await api('forum.block', { kind, id: x.id }); if (kind === 'post') history.back(); else route(); }) }, '屏蔽')]);
  const f = h('form', { onsubmit: busy('正在发布', async e => { const v = values(e.target); await api('forum.reply', { id, body: v.body, anon: !!v.anon }); route(); }) },
    field('你的回答', { name: 'body', id: 'rbody', required: true, maxLength: 3000 }, 'textarea'), h('label.tick', {}, h('input', { type: 'checkbox', name: 'anon', id: 'ranon' }), '匿名回答'), h('div', {}, h('button.main', {}, '发布回答')), p.mine ? null : h('p.soft', {}, '提问者点「有帮助」后，你会得到 1 棵小树苗。'));
  shell('home', [h('div', {}, h('a.soft', { href: '#home', onclick: e => { if (history.length > 1) { e.preventDefault(); history.back(); } } }, '返回'), h('h1', {}, p.title), h('p.soft', {}, byline(p), L`，${when(p.at)}${p.page ? L`，${p.lesson} 第 ${p.page} 页` : ''}`)), p.body ? h('p.pre', {}, p.body) : null, tools('post', p),
    h('ul.thread', {}, p.list.map(r => h('li', {}, h('p.pre', {}, r.body), h('p.soft', {}, byline(r), L`，${when(r.at)}`, r.helpful ? h('span.good', {}, '　提问者觉得有帮助') : ''),
      h('div.row', {}, r.canMark ? h('button', { onclick: busy('正在送出', async () => { await api('forum.helpful', { rid: r.id }); toast('已送出 1 棵小树苗。'); await route(); burstAt(document.querySelector('.good')); }) }, '有帮助，送一棵小树苗') : null, tools('reply', r))))), f]);
}

// ---------- 树林 ----------
async function forest(id) {
  const [f, list] = await Promise.all([api('forest.get', { id: id || me.id }), api('forest.list')]);
  const own = f.id === me.id; let deep = 0;
  const walk = d => { deep = scene?.deep(deep + d) ?? 0; };
  const box = [h('div', {}, h('h1', {}, own ? '我的树林' : L`${f.nick} 的树林`), h('p.count', {}, L`${f.trees} 棵树，${f.saplings} 棵小树苗`), own ? h('p', {}, f.trees + f.saplings ? '树来自学习时长，粉色的小树苗来自你帮助过的同学。' : '这里还没有树。点右上角的「计时」，学满 25 分钟就长出第一棵。') : null),
    h('div', {}, h('div.row', {}, h('button', { onclick: () => walk(.22) }, '往里走'), h('button', { onclick: () => walk(-.22) }, '往回走'), own ? null : h('a.btn', { href: '#forest' }, '回到我的树林')),
      list.length ? h('div.near', { 'aria-label': '参观同学的树林' }, list.map(u => h('a', { href: '#forest-' + u.id }, h('h3', {}, u.nick), h('span', {}, L`${u.trees} 棵树，${u.saplings} 棵小树苗`)))) : h('p', {}, '还没有同学公开树林。'))];
  shell('forest', box, 'open'); scene?.stay('forest'); scene?.forest(f, 0);
  const main = app.lastChild, tip = h('div.tip', { hidden: true }); main.append(tip);
  main.addEventListener('wheel', e => { if (e.target.closest('.near') && Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; if (document.documentElement.scrollHeight > innerHeight + 4) return; e.preventDefault(); walk(e.deltaY / 2600); }, { passive: false });
  main.addEventListener('click', e => { if (!e.target.closest('a, button')) scene?.bloom(e.clientX, e.clientY); });
  main.addEventListener('pointermove', e => { tip.style.left = `${e.clientX}px`; tip.style.top = `${e.clientY}px`; });
  scene?.hover(i => { tip.hidden = i < 0; if (i >= 0) tip.textContent = L`第 ${i + 1} 棵树，25 分钟`; });
}

// ---------- 我 ----------
async function mine() {
  me = await api('me');
  const s = h('select', { name: 'see', id: 'mesee' }, h('option', { value: 'all', selected: me.publicForest }, '所有人：只显示昵称和树的数量'), h('option', { value: 'me', selected: !me.publicForest }, '只有我自己'));
  shell('me', [h('h1', {}, '我'),
    h('form', { style: 'max-width:520px', onsubmit: busy('正在保存', async e => { const v = values(e.target); me = await api('me.update', { nick: v.nick, publicForest: v.see === 'all' }); toast('已保存。'); }) }, field('昵称', { name: 'nick', id: 'menick', value: me.nick, required: true, maxLength: 16 }), h('label', {}, '谁能参观我的树林', s), h('div', {}, h('button.main', {}, '保存'))),
    h('p', {}, L`一共学了 ${me.minutes} 分钟（只算长成树的时间）。`),
    me.blocks ? h('div.row', {}, h('span', {}, L`屏蔽了 ${me.blocks} 次`), h('button', { onclick: busy('正在取消', async () => { me = await api('me.unblockAll'); route(); }) }, '全部取消屏蔽')) : null,
    h('p.soft', {}, '账号保存在这个浏览器里，还没有密码登录。清除浏览器数据后，就回不到这个账号了。'),
    h('div', {}, h('button', { onclick: () => confirmBox('删除账号？', '你的课程、错题、树林和论坛内容会全部删除，不能恢复。', '删除全部数据', async () => { await api('me.delete'); await pdfStore.clear(); session.clear(); me = null; location.hash = ''; route(); }) }, '删除账号和全部数据'))]);
}

// ---------- 路由 ----------
let redraw = null, turn = 0;
async function route() {
  const now = ++turn; redraw = null;
  document.querySelectorAll('dialog').forEach(d => d.close());
  if (!me) return gate();
  const [, name, id] = location.hash.match(/^#([a-z]+)(?:-(.+))?$/) || [null, 'home'];
  const pages = { home, course, lesson, wrong, forum, post, forest, me: mine };
  try { await (pages[name] || home)(id); if (now === turn && name !== 'lesson') scrollTo(0, 0); } catch (e) { if (now !== turn) return; onError(e); if (e.code === 'NOT_FOUND') go('home'); }
}
addEventListener('hashchange', () => { if (me) route(); });
let rz, lastW = innerWidth; addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rz); rz = setTimeout(() => { if (me) paintTimer(); redraw?.(); }, 180); });

await connect();
if (session.get()) try { me = await api('me'); } catch (e) { if (e.code === 'AUTH') session.clear(); else onError(e); }
if (me) { scene?.forest(me); afterTimer(me.timer); }
route();
