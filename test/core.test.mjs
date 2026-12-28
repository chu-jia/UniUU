import test from 'node:test';
import assert from 'node:assert/strict';
import { createCore, emptyState, TREE_MS } from '../public/core.mjs';
import { createAI } from '../server/ai.mjs';

const pages = [{ text: '第一页讲边际成本的定义和计算方法，成本随产量变化，曲线先降后升。' }, { text: '第二页讲边际收益，以及两者相等时利润最大。' }];
const cd = { name: '经济学', school: 'UZH', code: 'EC 1', term: '2027 春' };
const setup = ai => { const state = emptyState(); let t = 1e12; const call = createCore({ state, ai, now: () => t, dailyLimit: 6 }); return { state, call, skip: ms => { t += ms; } }; };
const join = async (call, nick, o = {}) => (await call(null, 'signup', { nick, ...o })).token;
const code = c => e => e.code === c;

test('计时：满 25 分钟得 1 棵树，忘记关也只得 1 棵', async () => {
  const { call, skip } = setup(); const a = await join(call, 'A');
  await call(a, 'timer.start'); skip(TREE_MS - 1000);
  assert.equal((await call(a, 'timer.pause')).grew, false);
  skip(9e7); await call(a, 'timer.start'); skip(9e7);
  const t = await call(a, 'timer.get');
  assert.equal(t.trees, 1); assert.equal(t.grew, true); assert.equal(t.running, false);
  assert.equal((await call(a, 'timer.get')).trees, 1);
});

test('论坛：匿名不泄露身份，点有帮助只发一次树苗', async () => {
  const { call, state } = setup(); const [a, b, c] = [await join(call, '小林'), await join(call, '小周'), await join(call, '外人')];
  const ca = await call(a, 'course.create', cd), cb = await call(b, 'course.create', { ...cd, code: 'ec1', school: 'uzh' });
  const { id } = await call(a, 'forum.post', { cid: ca.id, title: '不懂', anon: true });
  const seen = await call(b, 'forum.list', { cid: cb.id });
  assert.equal(seen.length, 1);
  const s = JSON.stringify([seen, await call(b, 'forum.get', { id })]);
  assert.ok(!s.includes('小林') && !s.includes(state.tokens[a]));
  await assert.rejects(call(c, 'forum.get', { id }), code('NOT_FOUND'));
  const r = (await call(b, 'forum.reply', { id, body: '看第二页' })).list[0];
  await assert.rejects(call(b, 'forum.helpful', { rid: r.id }), code('FORBIDDEN'));
  await call(a, 'forum.helpful', { rid: r.id }); await call(a, 'forum.helpful', { rid: r.id });
  assert.equal((await call(b, 'me')).saplings, 1);
  const own = (await call(a, 'forum.reply', { id, body: '懂了' })).list.find(x => x.mine);
  await assert.rejects(call(a, 'forum.helpful', { rid: own.id }), code('FORBIDDEN'));
});

test('屏蔽匿名内容，不会让对方的实名帖消失', async () => {
  const { call } = setup(); const [a, b] = [await join(call, 'A'), await join(call, 'B')];
  const ca = await call(a, 'course.create', cd), cb = await call(b, 'course.create', cd);
  const x = await call(a, 'forum.post', { cid: ca.id, title: '匿名帖', anon: true }); await call(a, 'forum.post', { cid: ca.id, title: '实名帖' });
  await call(b, 'forum.block', { kind: 'post', id: x.id });
  assert.deepEqual((await call(b, 'forum.list', { cid: cb.id })).map(p => p.title), ['实名帖']);
});

test('三个人举报后自动隐藏', async () => {
  const { call } = setup(); const a = await join(call, 'A'), ca = await call(a, 'course.create', cd);
  const { id } = await call(a, 'forum.post', { cid: ca.id, title: '广告' }); let last;
  for (const n of ['B', 'C', 'D']) {
    const t = await join(call, n), c = await call(t, 'course.create', cd);
    assert.equal((await call(t, 'forum.list', { cid: c.id })).length, 1);
    await call(t, 'forum.report', { kind: 'post', id }); last = await call(t, 'forum.list', { cid: c.id });
  }
  assert.equal(last.length, 0);
});

test('树林：不公开就看不到，也不出现在列表', async () => {
  const { call, state } = setup(); const a = await join(call, 'A', { publicForest: false }), b = await join(call, 'B');
  const id = state.tokens[a];
  await assert.rejects(call(b, 'forest.get', { id }), code('NOT_FOUND'));
  assert.ok(!(await call(b, 'forest.list')).some(u => u.id === id));
  assert.equal((await call(a, 'forest.get', { id })).nick, 'A');
});

test('别人的课件拿不到；未登录不能用；没接 AI 会说明', async () => {
  const { call } = setup(); const [a, b] = [await join(call, 'A'), await join(call, 'B')];
  const c = await call(a, 'course.create', cd), l = await call(a, 'lesson.add', { cid: c.id, title: '一', pages });
  await assert.rejects(call(b, 'lesson.get', { id: l.id }), code('NOT_FOUND'));
  await assert.rejects(call('x', 'courses'), code('AUTH'));
  await assert.rejects(call(a, 'lesson.get', { id: '__proto__' }), code('NOT_FOUND'));
  await assert.rejects(call(a, 'lesson.explain', { id: l.id }), code('NO_AI'));
});

test('示例课：小测前不给答案，错题重做答对后移出', async () => {
  const { call } = setup(); const a = await join(call, 'A'); const c = await call(a, 'course.sample'); const id = c.lessons[0].id;
  const l = await call(a, 'lesson.get', { id });
  assert.ok(!('answer' in l.quiz[0]) && !('why' in l.quiz[0]));
  const after = await call(a, 'quiz.answer', { id, qid: 's1', choice: 0 });
  assert.equal(after.quiz[0].done.answer, 1);
  const [w] = await call(a, 'wrong.list'); assert.equal(w.fails, 1); assert.ok(!('answer' in w));
  assert.equal((await call(a, 'wrong.answer', { key: w.key, choice: 1 })).right, true);
  assert.equal((await call(a, 'wrong.list')).length, 0);
});

test('删除账号后不留下内容', async () => {
  const { call, state } = setup(); const a = await join(call, '要走的人'); const uid = state.tokens[a];
  const c = await call(a, 'course.create', cd); await call(a, 'lesson.add', { cid: c.id, title: '一', pages }); await call(a, 'forum.post', { cid: c.id, title: '问' });
  await call(a, 'me.delete'); assert.ok(!JSON.stringify(state).includes(uid));
});

test('AI：整条流程、漏要点重写、坏格式重试、每日上限', async () => {
  let stories = 0, explains = 0; const seen = [];
  const pt = n => ({ title: '点' + n, page: n, body: 'b', key: 'k', trap: 't' });
  const reply = p => {
    if (p.includes('"points"')) return ++explains === 1 ? '不是 JSON' : '```json\n' + JSON.stringify({ points: [pt(1), pt(2), pt(99)] }) + '\n```';
    if (p.includes('"questions"')) return JSON.stringify({ questions: Array.from({ length: 5 }, (_, i) => ({ q: '题' + i, options: ['a', 'b', 'c', 'd'], answer: 2, why: 'w', topic: 't', page: 1, level: '应用' })) });
    if (p.includes('"card"')) return '{"card":["甲","乙"],"trap":"错"}';
    if (p.includes('"stated"')) return JSON.stringify({ stated: [true, stories > 1] });
    if (p.includes('"story"')) { stories++; return '{"story":"从前"}'; }
    return '{"text":"答","pages":[2,50]}';
  };
  const ai = createAI({ GEMINI_API_KEY: 'k' }, async (url, o) => { const b = JSON.parse(o.body); seen.push(b); return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: reply(b.contents[0].parts[0].text) }] } }] })); });
  const { call } = setup(ai); const a = await join(call, 'A'); const c = await call(a, 'course.create', cd); const { id } = await call(a, 'lesson.add', { cid: c.id, title: '一', pages });
  assert.equal((await call(a, 'lesson.explain', { id })).points.length, 2);
  assert.deepEqual((await call(a, 'lesson.ask', { id, q: '?', image: 'data:image/png;base64,AAAA' })).chat[0].pages, [2]);
  assert.ok(seen.at(-1).contents[0].parts[0].text.includes('不要说出最终答案')); assert.equal(seen.at(-1).contents[0].parts[1].inline_data.data, 'AAAA');
  const s = (await call(a, 'lesson.story', { id, point: 0, world: '运动' })).story; assert.equal(stories, 2); assert.equal(s.checked, true);
  const q = await call(a, 'quiz.make', { id }); assert.equal(q.quiz.length, 5);
  await call(a, 'quiz.answer', { id, qid: q.quiz[0].id, choice: 0 }); await call(a, 'quiz.make', { id, again: true });
  assert.equal((await call(a, 'wrong.list'))[0].q, '题0');
  await call(a, 'lesson.ask', { id, q: '?' }); await assert.rejects(call(a, 'lesson.ask', { id, q: '?' }), code('LIMIT'));
});

test('AI：兼容接口的格式', async () => {
  let got; const ai = createAI({ AI_BASE_URL: 'https://x/v1/', AI_API_KEY: 'k', AI_MODEL: 'm' }, async (u, o) => { got = [u, JSON.parse(o.body)]; return new Response(JSON.stringify({ choices: [{ message: { content: '{"text":"好","pages":[]}' } }] })); });
  const r = await ai.answer({ title: 't', pages: [{ n: 1, text: 'x' }], chat: [] }, { explainLang: '中文' }, { question: 'q' });
  assert.equal(r.text, '好'); assert.equal(got[0], 'https://x/v1/chat/completions'); assert.equal(got[1].model, 'm');
});

test('小优：常见问题用数据回答不耗 AI；其余交给 AI；别人的课件不会混进来', async () => {
  let got; const ai = { helper: async x => { got = x; return { a: '好的', go: null }; } };
  const { call, state } = setup(ai); const [a, b] = [await join(call, 'A'), await join(call, 'B')];
  const ca = await call(a, 'course.create', cd), l = await call(a, 'lesson.add', { cid: ca.id, title: '一', pages });
  assert.equal((await call(a, 'elf.ask', { q: '我接下来该学什么？' })).list[0].go.to, `lesson-${l.id}`); assert.equal(got, undefined);
  await call(a, 'elf.ask', { q: '随便聊聊', lid: l.id, page: 1 }); assert.equal(got.lesson.id, l.id); assert.equal(got.history.length, 1);
  await call(b, 'elf.ask', { q: '你好', lid: l.id }); assert.equal(got.lesson, null);
  const uid = state.tokens[a]; await call(a, 'me.delete'); assert.ok(!state.elf[uid]);
  const plain = setup(); const c = await join(plain.call, 'C'); assert.match((await plain.call(c, 'elf.ask', { q: '量子力学是什么' })).list[0].a, /接上 AI/);
});

test('小优：AI 回答的按钮只能是允许的页面', async () => {
  const mk = go => createAI({ AI_BASE_URL: 'https://x', AI_API_KEY: 'k', AI_MODEL: 'm' }, async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ text: '好', go }) } }] })));
  const x = { question: 'q', lesson: null, page: null, courses: [], weak: [], history: [] };
  assert.equal((await mk('https://bad').helper(x)).go, null); assert.equal((await mk('wrong').helper(x)).go.to, 'wrong');
});

test('精灵按进度长大：0、一点点、一半、全部学完；长大只提醒一次', async () => {
  const { call, state } = setup(); const a = await join(call, 'A'); const s = await call(a, 'course.sample'), id = s.lessons[0].id, at = async () => (await call(a, 'course.get', { id: s.id }));
  assert.equal(s.stage, 0); assert.equal(s.evolved, null);
  await call(a, 'quiz.answer', { id, qid: 's1', choice: 1 }); assert.deepEqual((await at()).evolved, { from: 0, to: 1 });
  await call(a, 'course.seen', { id: s.id }); assert.equal((await at()).evolved, null);
  await call(a, 'quiz.answer', { id, qid: 's2', choice: 1 }); await call(a, 'quiz.answer', { id, qid: 's3', choice: 1 }); assert.equal((await at()).stage, 2);
  await call(a, 'quiz.answer', { id, qid: 's4', choice: 1 }); await call(a, 'quiz.answer', { id, qid: 's5', choice: 1 }); assert.equal((await at()).stage, 3);
  const c = await call(a, 'course.create', { ...cd, planned: 2 }), l = await call(a, 'lesson.add', { cid: c.id, title: '一', pages });
  state.lessons[l.id].points = [{}]; assert.equal((await call(a, 'course.get', { id: c.id })).progress, .15);
  assert.equal((await call(a, 'course.update', { id: c.id, planned: 10 })).planned, 10); await assert.rejects(call(a, 'course.update', { id: c.id, planned: 0.5 }), code('INPUT'));
});

test('学期按日期自动排', async () => {
  const { terms } = await import('../public/lists.mjs');
  assert.deepEqual(terms(new Date(2026, 11, 28)), ['2026 秋季', '2027 春季', '2027 秋季', '2028 春季']); assert.equal(terms(new Date(2027, 0, 9))[0], '2026 秋季'); assert.equal(terms(new Date(2027, 2, 9))[0], '2027 春季');
});

test('评分：每人一个，可以改，注销后移除', async () => {
  const { call } = setup(); const a = await join(call, 'A'), b = await join(call, 'B');
  await call(a, 'rate.set', { stars: 2 }); await call(a, 'rate.set', { stars: 4 }); assert.deepEqual(await call(b, 'rate.set', { stars: 5 }), { mine: 5, count: 2, average: 4.5 });
  await assert.rejects(call(a, 'rate.set', { stars: 6 }), code('INPUT')); await call(b, 'me.delete'); assert.deepEqual(await call(a, 'rate.get'), { mine: 4, count: 1, average: 4 });
});
