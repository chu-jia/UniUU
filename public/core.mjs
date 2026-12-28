// UniUU 的全部业务规则。服务器和浏览器演示模式共用这一个文件。
// 数据关系：用户 → 课程 → 每节课 → 小测 / 错题；同一课程码的人共用一个论坛。
import { SAMPLE } from './sample.mjs';

export const TREE_MS = 25 * 60 * 1000;
const HIDE_AFTER_REPORTS = 3;
export const STAGES = ['幼年期 · 星种', '少年期 · 星芽', '青年期 · 月蝶', '成年期 · 星月守护者'];

export class AppError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const fail = (code, message) => { throw new AppError(code, message); };

export const emptyState = () => ({
  v: 1, users: {}, tokens: {}, courses: {}, lessons: {}, wrong: {},
  posts: {}, replies: {}, reports: [], timers: {}, usage: {},
});

const rid = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
const text = (v, max, label, { min = 1 } = {}) => {
  const s = String(v ?? '').trim();
  if (s.length < min) fail('INPUT', `请填写${label}`);
  if (s.length > max) fail('INPUT', `${label}最多 ${max} 个字`);
  return s;
};
const norm = s => s.toLowerCase().replace(/\s+/g, '');
const own = (map, id, uid, label) => {
  const x = Object.hasOwn(map, id) ? map[id] : null;
  if (!x || x.uid !== uid) fail('NOT_FOUND', `找不到这${label}`);
  return x;
};

export function createCore({ state, save = () => {}, now = Date.now, ai = null, dailyLimit = 80 }) {
  const S = state;

  S.elf ||= {}; // 小优助手的对话
  S.ratings ||= {}; // 每人一个评分，可以改

  // ---------- 内部工具 ----------
  const hubKey = c => [c.school, c.code, c.term].map(norm).join('|');
  const lessonsOf = cid => Object.values(S.lessons).filter(l => l.cid === cid).sort((a, b) => a.no - b.no);
  const useAI = (uid) => {
    if (!ai) fail('NO_AI', '还没有接上 AI。演示模式下请先看示例课；接入方法见 README。');
    const day = new Date(now()).toISOString().slice(0, 10);
    const u = S.usage[uid]?.day === day ? S.usage[uid] : { day, n: 0 };
    if (u.n >= dailyLimit) fail('LIMIT', '今天的 AI 次数用完了，明天再来。');
    u.n++; S.usage[uid] = u;
    return ai;
  };
  const publicUser = u => ({ id: u.id, nick: u.nick, trees: u.trees, saplings: u.saplings });

  const quizView = l => (l.quiz || []).map(q => ({
    id: q.id, q: q.q, options: q.options, page: q.page, topic: q.topic, level: q.level,
    reported: !!q.reported,
    done: q.done ? { choice: q.done.choice, answer: q.answer, why: q.why } : null,
  }));
  const lessonView = l => ({
    id: l.id, cid: l.cid, no: l.no, title: l.title, pages: l.pages, sample: !!l.sample,
    points: l.points || null, chat: l.chat, story: l.story || null, quiz: quizView(l),
    faq: l.sample ? SAMPLE.faq.map(f => f.q) : [],
  });
  const lessonBrief = l => ({
    id: l.id, no: l.no, title: l.title, pageCount: l.pages.length,
    explained: !!l.points, quizTotal: l.quiz?.length || 0,
    quizDone: (l.quiz || []).filter(q => q.done).length,
    quizRight: (l.quiz || []).filter(q => q.done && q.done.choice === q.answer).length,
  });
  // 一节课的进度：看过讲解算三成，做完小测算七成；示例课自带讲解，只看小测
  const lessonDone = l => { const quiz = l.quiz?.length ? l.quiz.filter(q => q.done).length / l.quiz.length : 0; return l.sample ? quiz : (l.points ? .3 : 0) + .7 * quiz; };
  const plannedOf = (c, n) => Math.max(1, n, c.planned || (c.sample ? 1 : 14));
  const stageOf = p => (p <= 0 ? 0 : p < .5 ? 1 : p < .999 ? 2 : 3);
  const courseView = c => {
    const ls = lessonsOf(c.id), planned = plannedOf(c, ls.length), progress = Math.min(1, ls.reduce((s, l) => s + lessonDone(l), 0) / planned), stage = stageOf(progress);
    return {
      planned, progress, stage, evolved: stage > (c.seen || 0) ? { from: c.seen || 0, to: stage } : null,
      id: c.id, name: c.name, school: c.school, code: c.code, term: c.term, exam: c.exam,
      explainLang: c.explainLang, quizLang: c.quizLang, sample: !!c.sample,
      lessons: ls.map(lessonBrief),
      wrong: Object.values(S.wrong).filter(w => w.cid === c.id && !w.cleared).length,
      classmates: new Set(Object.values(S.courses).filter(x => x.hub === c.hub).map(x => x.uid)).size - 1,
    };
  };

  // 计时：每一段最多计到「这棵树长满」为止，所以忘记关也不会多得树。
  const settle = (uid) => {
    const t = S.timers[uid] ||= { banked: 0, since: null };
    if (t.since !== null) {
      t.banked = Math.min(TREE_MS, t.banked + Math.max(0, now() - t.since));
      t.since = t.banked >= TREE_MS ? null : now();
    }
    let grew = false;
    if (t.banked >= TREE_MS) {
      t.banked = 0; t.since = null; grew = true;
      S.users[uid].trees++; S.users[uid].minutes += 25;
    }
    return grew;
  };
  const timerView = (uid, grew) => {
    const t = S.timers[uid];
    return { running: t.since !== null, ms: t.banked, need: TREE_MS, grew, trees: S.users[uid].trees };
  };

  // ---------- 论坛 ----------
  const isBlocked = (uid, x) => (S.users[uid].blocks || []).some(b => b.uid === x.uid && (!b.anonOnly || x.anon));
  const visible = (uid, x) => x.uid === uid || (!isBlocked(uid, x) && !x.hidden);
  const who = (x, post) => {
    if (x.anon) return { name: x.uid === post?.uid && post?.anon ? '匿名提问者' : '匿名同学', forest: null };
    const u = S.users[x.uid];
    return u ? { name: u.nick, forest: u.publicForest ? u.id : null } : { name: '已注销的同学', forest: null };
  };
  const enrolled = (uid, hub) => Object.values(S.courses).some(c => c.uid === uid && c.hub === hub);
  const repliesOf = pid => Object.values(S.replies).filter(r => r.pid === pid);
  const getPost = (uid, id) => {
    const p = Object.hasOwn(S.posts, id) ? S.posts[id] : null;
    if (!p || !enrolled(uid, p.hub) || !visible(uid, p)) fail('NOT_FOUND', '找不到这个问题');
    return p;
  };
  const postBrief = (uid, p) => {
    const rs = repliesOf(p.id).filter(r => visible(uid, r));
    return { id: p.id, title: p.title, body: p.body, lesson: p.lesson, page: p.page, at: p.at, ...who(p, p), mine: p.uid === uid, replies: rs.length, solved: rs.some(r => r.helpful) };
  };
  const findContent = (uid, kind, id) => {
    if (kind === 'post') return getPost(uid, id);
    const r = Object.hasOwn(S.replies, id) ? S.replies[id] : null;
    if (!r) fail('NOT_FOUND', '找不到这条回答');
    getPost(uid, r.pid);
    return r;
  };

  const addCourse = (uid, d) => {
    const c = { id: rid(), uid, ...d };
    c.hub = d.sample ? 'sample' : hubKey(c);
    S.courses[c.id] = c;
    return c;
  };
  const markWrong = (uid, l, q, right) => {
    const key = `${l.id}:${q.id}`;
    const w = S.wrong[key];
    if (!right) S.wrong[key] = { key, uid, cid: l.cid, lid: l.id, qid: q.id, topic: q.topic, fails: (w?.fails || 0) + 1, cleared: false };
    else if (w) w.cleared = true;
  };
  const lessonsPlanned = v => { const n = Number(v || 14); if (!Number.isInteger(n) || n < 1 || n > 60) fail('INPUT', '一共几节课，请填 1 到 60'); return n; };
  const checkChoice = (q, choice) => {
    if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length) fail('INPUT', '请选择一个答案');
  };

  // ---------- 小优助手 ----------
  const IDEAS = ['我接下来该学什么？', '我哪些地方还没掌握？', '怎么得到一棵树？'];
  const weak = uid => [...new Set(Object.values(S.wrong).filter(w => w.uid === uid && !w.cleared).map(w => w.topic))];
  // 不需要 AI 的问题直接用数据回答，省额度，也更准
  const known = (uid, q, loose) => {
    const w = weak(uid), mine = Object.values(S.courses).filter(c => c.uid === uid), is = (t, re) => q === t || (loose && re.test(q));
    if (is(IDEAS[1], /错题|掌握|薄弱|mistake|master|weak/i)) return w.length ? { a: `错题本里还有这些知识点：${w.slice(0, 6).join('、')}。答对一次就会移出。`, go: { to: 'wrong', label: '去复习错题' } } : { a: '错题本是空的。做完小测，答错的题会自动放进去。' };
    if (is(IDEAS[0], /接下来|下一步|学什么|next|what should i/i)) {
      if (w.length) return { a: `先把错题里的「${w[0]}」补上，再学新的一节。`, go: { to: 'wrong', label: '去复习错题' } };
      for (const c of mine) for (const l of lessonsOf(c.id)) if (!l.quiz?.length || l.quiz.some(x => !x.done)) return { a: `「${c.name}」第 ${l.no} 节「${l.title}」的小测还没做完，从这里继续吧。`, go: { to: `lesson-${l.id}`, label: '继续学' } };
      return { a: mine.length ? '现有的课都学完了，可以上传下一节课的课件。' : '先加入一门课，再上传第一节课的课件。', go: { to: 'home', label: '去看课程' } };
    }
    if (is(IDEAS[2], /树|计时|tree|timer|sapling/i)) return { a: '点右上角的「计时」，学满 25 分钟就长出一棵树。回答同学的问题，对方点「有帮助」后，你会得到一棵小树苗。', go: { to: 'forest', label: '看我的树林' } };
    if (loose) {
      if (/匿名|论坛|同学|anonym|forum|classmate/i.test(q)) return { a: '进入一门课，点「课程论坛」就能提问，默认匿名。同学看不到你是谁，网站后台有记录，用来处理举报。' };
      if (/上传|课件|pdf|ppt|upload|slide/i.test(q)) return { a: '进入一门课，把 PDF 或 PPTX 拖到上传框里就行。扫描版课件暂时读不了。' };
      const f = SAMPLE.faq.find(x => x.q === q) || (/什么是过拟合|what.*overfit/i.test(q) ? { a: `${SAMPLE.points[0].body}\n\n记住：${SAMPLE.points[0].key}` } : /过拟合|overfit/i.test(q) ? SAMPLE.faq[0] : /验证集|测试集|validation set|test set/i.test(q) ? SAMPLE.faq[1] : /折|fold/i.test(q) ? SAMPLE.faq[2] : null);
      if (f) return { a: f.a };
      return { a: '这个问题要接上 AI 我才能回答。现在我只会回答关于这个网站和示例课的问题，接入方法写在 README 里。' };
    }
    return null;
  };
  const elfView = uid => ({ list: (S.elf[uid] || []).map(({ q, a, go }) => ({ q, a, go })), ideas: IDEAS });

  // ---------- 对外动作 ----------
  const open = {
    signup({ nick, publicForest }) {
      const u = { id: rid(), nick: text(nick, 16, '昵称'), publicForest: publicForest !== false, trees: 0, saplings: 0, minutes: 0, blocks: [], at: now() };
      const token = rid() + rid();
      S.users[u.id] = u; S.tokens[token] = u.id;
      return { token };
    },
  };

  const act = {
    me(uid) {
      const grew = settle(uid);
      const u = S.users[uid];
      return { ...publicUser(u), minutes: u.minutes, publicForest: u.publicForest, blocks: u.blocks.length, timer: timerView(uid, grew), ai: !!ai };
    },
    'me.update'(uid, { nick, publicForest }) {
      const u = S.users[uid];
      if (nick !== undefined) u.nick = text(nick, 16, '昵称');
      if (publicForest !== undefined) u.publicForest = !!publicForest;
      return act.me(uid);
    },
    'me.unblockAll'(uid) { S.users[uid].blocks = []; return act.me(uid); },
    'me.delete'(uid) {
      const gone = (map, f) => { for (const k of Object.keys(map)) if (f(map[k], k)) delete map[k]; };
      const posts = new Set(Object.values(S.posts).filter(p => p.uid === uid).map(p => p.id));
      gone(S.replies, r => r.uid === uid || posts.has(r.pid));
      gone(S.posts, p => p.uid === uid);
      for (const m of [S.courses, S.lessons, S.wrong]) gone(m, x => x.uid === uid);
      gone(S.tokens, id => id === uid);
      S.reports = S.reports.filter(r => r.by !== uid);
      for (const u of Object.values(S.users)) u.blocks = u.blocks.filter(b => b.uid !== uid);
      delete S.timers[uid]; delete S.usage[uid]; delete S.elf[uid]; delete S.ratings[uid]; delete S.users[uid];
      return {};
    },

    'courses'(uid) { return Object.values(S.courses).filter(c => c.uid === uid).map(courseView); },
    'course.get'(uid, { id }) { return courseView(own(S.courses, id, uid, '门课')); },
    'course.create'(uid, d) {
      const c = {
        name: text(d.name, 40, '课程名'), school: text(d.school, 40, '学校'), code: text(d.code, 24, '课程码'), term: text(d.term, 16, '学期'),
        exam: /^\d{4}-\d\d-\d\d$/.test(d.exam || '') ? d.exam : null, planned: lessonsPlanned(d.planned),
        explainLang: text(d.explainLang || '中文', 16, '讲解语言'), quizLang: text(d.quizLang || '中文', 16, '出题语言'),
      };
      if (Object.values(S.courses).some(x => x.uid === uid && x.hub === hubKey(c))) fail('INPUT', '你已经加入这门课了');
      return courseView(addCourse(uid, c));
    },
    'course.update'(uid, { id, planned, exam }) {
      const c = own(S.courses, id, uid, '门课');
      if (planned !== undefined) c.planned = lessonsPlanned(planned);
      if (exam !== undefined) c.exam = /^\d{4}-\d\d-\d\d$/.test(exam || '') ? exam : null;
      return courseView(c);
    },
    'course.seen'(uid, { id }) { const c = own(S.courses, id, uid, '门课'); c.seen = courseView(c).stage; return courseView(c); },
    'course.sample'(uid) {
      const had = Object.values(S.courses).find(c => c.uid === uid && c.sample);
      if (had) return courseView(had);
      const c = addCourse(uid, { ...SAMPLE.course, sample: true });
      const l = { id: rid(), uid, cid: c.id, no: 1, title: SAMPLE.title, pages: SAMPLE.pages, sample: true, points: SAMPLE.points, chat: [], quiz: structuredClone(SAMPLE.quiz), story: null };
      S.lessons[l.id] = l;
      return courseView(c);
    },
    'course.delete'(uid, { id }) {
      own(S.courses, id, uid, '门课');
      for (const [k, w] of Object.entries(S.wrong)) if (w.cid === id) delete S.wrong[k];
      for (const [k, l] of Object.entries(S.lessons)) if (l.cid === id) delete S.lessons[k];
      delete S.courses[id];
      return {};
    },

    'lesson.add'(uid, { cid, title, pages }) {
      const c = own(S.courses, cid, uid, '门课');
      if (!Array.isArray(pages) || !pages.length) fail('INPUT', '这份课件没有内容');
      if (pages.length > 200) fail('INPUT', '一份课件最多 200 页，请拆开上传');
      const clean = pages.map((p, i) => ({ n: i + 1, text: String(p?.text ?? '').slice(0, 8000) }));
      const total = clean.reduce((s, p) => s + p.text.trim().length, 0);
      if (total < 40) fail('INPUT', '没有读到文字。扫描版课件暂不支持，请换成能选中文字的 PDF 或 PPTX。');
      if (total > 400000) fail('INPUT', '这份课件文字太多，请拆开上传');
      const no = (lessonsOf(cid).at(-1)?.no || 0) + 1;
      const l = { id: rid(), uid, cid: c.id, no, title: text(title, 80, '标题'), pages: clean, points: null, chat: [], quiz: null, story: null };
      S.lessons[l.id] = l;
      return lessonView(l);
    },
    'lesson.get'(uid, { id }) { return lessonView(own(S.lessons, id, uid, '节课')); },
    'lesson.delete'(uid, { id }) {
      own(S.lessons, id, uid, '节课');
      for (const [k, w] of Object.entries(S.wrong)) if (w.lid === id) delete S.wrong[k];
      delete S.lessons[id];
      return {};
    },
    async 'lesson.explain'(uid, { id }) {
      const l = own(S.lessons, id, uid, '节课');
      if (!l.points) l.points = await useAI(uid).explain(l, S.courses[l.cid]);
      return lessonView(l);
    },
    async 'lesson.ask'(uid, { id, q, page, image, full }) {
      const l = own(S.lessons, id, uid, '节课');
      const question = text(q || (image ? '请看这张照片里的题目' : ''), 2000, '问题');
      if (image && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) fail('INPUT', '只支持 JPG、PNG 或 WebP 图片');
      const ready = l.sample && !image ? SAMPLE.faq.find(f => f.q === question) : null;
      const at = Number.isInteger(page) && page >= 1 && page <= l.pages.length ? page : null;
      const a = ready ? { text: ready.a, pages: ready.pages } : await useAI(uid).answer(l, S.courses[l.cid], { question, page: at, image, full: !!full });
      l.chat.push({ q: question, photo: !!image, page: at, a: a.text, pages: a.pages, hint: !!image && !full });
      if (l.chat.length > 60) l.chat.shift();
      return lessonView(l);
    },
    async 'lesson.story'(uid, { id, point, world }) {
      const l = own(S.lessons, id, uid, '节课');
      const p = l.points?.[point];
      if (!p) fail('INPUT', '请先生成讲解，再选一个知识点');
      const w = ['做饭', '运动', '自然', '机器', '日常安排'].includes(world) ? world : '做饭';
      const ready = l.sample && !ai ? SAMPLE.story : null;
      if (ready) l.story = { ...ready };
      else l.story = { ...(await useAI(uid).story(l, S.courses[l.cid], p, w)), point: p.title, world: w, page: p.page };
      return lessonView(l);
    },

    async 'quiz.make'(uid, { id, again }) {
      const l = own(S.lessons, id, uid, '节课');
      if (l.quiz?.length && !again) return lessonView(l);
      const old = (l.quiz || []);
      const brain = useAI(uid);
      if (!l.points) l.points = await brain.explain(l, S.courses[l.cid]);
      const made = await brain.quiz(l, S.courses[l.cid], old.map(q => q.q));
      // 旧错题仍要能重做，所以只移除没有留下错题的旧题。
      l.archive = [...(l.archive || []), ...old.filter(q => S.wrong[`${l.id}:${q.id}`] && !S.wrong[`${l.id}:${q.id}`].cleared)];
      l.quiz = made.map(q => ({ id: rid(), ...q }));
      return lessonView(l);
    },
    'quiz.answer'(uid, { id, qid, choice }) {
      const l = own(S.lessons, id, uid, '节课');
      const q = l.quiz?.find(x => x.id === qid) || fail('NOT_FOUND', '找不到这道题');
      if (q.done) return lessonView(l);
      checkChoice(q, choice);
      q.done = { choice };
      if (!q.reported) markWrong(uid, l, q, choice === q.answer);
      return lessonView(l);
    },
    'quiz.report'(uid, { id, qid, why }) {
      const l = own(S.lessons, id, uid, '节课');
      const q = [...(l.quiz || []), ...(l.archive || [])].find(x => x.id === qid) || fail('NOT_FOUND', '找不到这道题');
      q.reported = String(why || '题目有误').slice(0, 200);
      delete S.wrong[`${l.id}:${q.id}`]; // 报错的题不算进错题本
      return lessonView(l);
    },

    'rate.get'(uid) { const all = Object.values(S.ratings); return { mine: S.ratings[uid] || 0, count: all.length, average: all.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length * 10) / 10 : 0 }; },
    'rate.set'(uid, { stars }) { if (!Number.isInteger(stars) || stars < 1 || stars > 5) fail('INPUT', '请选 1 到 5 星'); S.ratings[uid] = stars; return act['rate.get'](uid); },

    'elf.get'(uid) { return elfView(uid); },
    'elf.clear'(uid) { delete S.elf[uid]; return elfView(uid); },
    async 'elf.ask'(uid, { q, lid, page }) {
      const question = text(q, 1000, '问题');
      let r = known(uid, question, !ai);
      if (!r) {
        const l = lid && Object.hasOwn(S.lessons, lid) && S.lessons[lid].uid === uid ? S.lessons[lid] : null;
        const courses = Object.values(S.courses).filter(c => c.uid === uid).map(c => ({ 课程: c.name, 考试: c.exam, 课: lessonsOf(c.id).map(x => x.title) }));
        r = await useAI(uid).helper({ question, lesson: l, page: l && Number.isInteger(page) ? page : null, courses, weak: weak(uid).slice(0, 12), history: (S.elf[uid] || []).slice(-5) });
      }
      (S.elf[uid] ||= []).push({ q: question, a: r.a, go: r.go || null }); if (S.elf[uid].length > 30) S.elf[uid].shift();
      return elfView(uid);
    },

    'wrong.list'(uid, { cid } = {}) {
      return Object.values(S.wrong).filter(w => w.uid === uid && !w.cleared && (!cid || w.cid === cid)).map(w => {
        const l = S.lessons[w.lid];
        const q = [...(l.quiz || []), ...(l.archive || [])].find(x => x.id === w.qid);
        return { key: w.key, topic: w.topic, fails: w.fails, course: S.courses[w.cid].name, cid: w.cid, lid: l.id, lesson: l.no, q: q.q, options: q.options, page: q.page };
      });
    },
    'wrong.answer'(uid, { key, choice }) {
      const w = own(S.wrong, key, uid, '道错题');
      const l = S.lessons[w.lid];
      const q = [...(l.quiz || []), ...(l.archive || [])].find(x => x.id === w.qid);
      checkChoice(q, choice);
      const right = choice === q.answer;
      markWrong(uid, l, q, right);
      return { right, answer: q.answer, why: q.why };
    },

    'forum.list'(uid, { cid }) {
      const c = own(S.courses, cid, uid, '门课');
      return Object.values(S.posts).filter(p => p.hub === c.hub && visible(uid, p)).sort((a, b) => b.at - a.at).slice(0, 100).map(p => postBrief(uid, p));
    },
    'forum.post'(uid, d) {
      const c = own(S.courses, d.cid, uid, '门课');
      const p = {
        id: rid(), uid, hub: c.hub, title: text(d.title, 80, '问题'), body: text(d.body, 3000, '补充说明', { min: 0 }), anon: !!d.anon,
        lesson: d.lesson ? String(d.lesson).slice(0, 80) : null, page: Number.isInteger(d.page) && d.page > 0 ? d.page : null, at: now(),
      };
      S.posts[p.id] = p;
      return { id: p.id };
    },
    'forum.get'(uid, { id }) {
      const p = getPost(uid, id);
      return {
        ...postBrief(uid, p),
        list: repliesOf(p.id).filter(r => visible(uid, r)).sort((a, b) => (b.helpful ? 1 : 0) - (a.helpful ? 1 : 0) || a.at - b.at)
          .map(r => ({ id: r.id, body: r.body, at: r.at, helpful: !!r.helpful, mine: r.uid === uid, ...who(r, p), canMark: p.uid === uid && r.uid !== uid && !r.helpful })),
      };
    },
    'forum.reply'(uid, { id, body, anon }) {
      const p = getPost(uid, id);
      const r = { id: rid(), uid, pid: p.id, body: text(body, 3000, '回答'), anon: !!anon, at: now() };
      S.replies[r.id] = r;
      return act['forum.get'](uid, { id });
    },
    'forum.helpful'(uid, { rid: r0 }) {
      const r = findContent(uid, 'reply', r0);
      const p = S.posts[r.pid];
      if (p.uid !== uid) fail('FORBIDDEN', '只有提问者能点「有帮助」');
      if (r.uid === uid) fail('FORBIDDEN', '不能给自己的回答点「有帮助」');
      if (!r.helpful) { r.helpful = true; if (S.users[r.uid]) S.users[r.uid].saplings++; }
      return act['forum.get'](uid, { id: p.id });
    },
    'forum.remove'(uid, { kind, id }) {
      const x = findContent(uid, kind, id);
      if (x.uid !== uid) fail('FORBIDDEN', '只能删除自己发的内容');
      if (kind === 'post') { for (const r of repliesOf(id)) delete S.replies[r.id]; delete S.posts[id]; } else delete S.replies[id];
      return {};
    },
    'forum.report'(uid, { kind, id, why }) {
      const x = findContent(uid, kind, id);
      if (x.uid === uid) fail('INPUT', '不能举报自己的内容');
      if (!S.reports.some(r => r.by === uid && r.id === id)) S.reports.push({ by: uid, kind: kind === 'post' ? 'post' : 'reply', id, why: String(why || '').slice(0, 200), at: now() });
      if (S.reports.filter(r => r.id === id).length >= HIDE_AFTER_REPORTS) x.hidden = true;
      return {};
    },
    'forum.block'(uid, { kind, id }) {
      const x = findContent(uid, kind, id);
      if (x.uid === uid) fail('INPUT', '不能屏蔽自己');
      // 从匿名内容屏蔽时，只隐藏对方的匿名内容。否则对方的实名帖一起消失，就暴露了身份。
      S.users[uid].blocks.push({ uid: x.uid, anonOnly: !!x.anon });
      return {};
    },

    'timer.start'(uid) { settle(uid); S.timers[uid].since = now(); return timerView(uid, false); },
    'timer.pause'(uid) { const grew = settle(uid); S.timers[uid].since = null; return timerView(uid, grew); },
    'timer.get'(uid) { return timerView(uid, settle(uid)); },

    'forest.list'(uid) {
      return Object.values(S.users).filter(u => u.publicForest && u.id !== uid).sort((a, b) => b.trees - a.trees || b.saplings - a.saplings).slice(0, 60).map(publicUser);
    },
    'forest.get'(uid, { id }) {
      const u = Object.hasOwn(S.users, id) ? S.users[id] : null;
      if (!u || (!u.publicForest && id !== uid)) fail('NOT_FOUND', '这片树林没有公开');
      return publicUser(u);
    },
  };

  if (!S.users['demo-a']) seedSample(S, now);

  return async function call(token, action, payload = {}) {
    if (Object.hasOwn(open, action)) { const r = open[action](payload || {}); await save(); return r; }
    if (!Object.hasOwn(act, action)) fail('NOT_FOUND', '没有这个操作');
    const uid = token && Object.hasOwn(S.tokens, token) ? S.tokens[token] : null;
    if (!uid) fail('AUTH', '请先填写昵称');
    const r = await act[action](uid, payload || {});
    await save();
    return structuredClone(r);
  };
}

// 示例课论坛和树林里的虚构同学，名字都带「示例」。
function seedSample(S, now) {
  for (const [id, nick, trees, saplings] of [['demo-a', '示例同学 A', 14, 3], ['demo-b', '示例同学 B', 6, 8], ['demo-c', '示例同学 C', 23, 1]])
    S.users[id] = { id, nick, trees, saplings, minutes: trees * 25, publicForest: true, blocks: [], at: now() };
  SAMPLE.posts.forEach((p, i) => {
    const pid = `demo-p${i}`;
    S.posts[pid] = { id: pid, uid: p.uid, hub: 'sample', title: p.title, body: p.body, anon: p.anon, lesson: SAMPLE.title, page: p.page, at: now() - (i + 1) * 5400000 };
    p.replies.forEach((r, j) => { S.replies[`${pid}r${j}`] = { id: `${pid}r${j}`, uid: r.uid, pid, body: r.body, anon: false, helpful: r.helpful, at: now() - i * 3600000 }; });
  });
}
