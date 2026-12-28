import test from 'node:test';
import assert from 'node:assert/strict';
import { createCore, emptyState, TREE_MS } from '../public/core.mjs';
import { createAI } from '../server/ai.mjs';
import { auth } from '../server/auth.mjs';
import { supabaseStore } from '../server/store.mjs';

const pages = [{ text: 'Page one defines marginal cost and shows how to calculate it as output changes.' }, { text: 'Page two covers marginal revenue and where profit is highest.' }];
const cd = { name: 'Economics', school: 'UZH', code: 'EC 1', term: 'Spring 2027' };
const setup = ai => { const state = emptyState(); let t = 1e12; const call = createCore({ state, ai, now: () => t, dailyLimit: 6 }); return { state, call, skip: ms => { t += ms; } }; };
const join = async (call, nick, o = {}) => (await call(null, 'signup', { nick, ...o })).token;
const code = c => e => e.code === c;

test('timer: 25 minutes grows 1 tree, and forgetting to stop it still gives only 1', async () => {
  const { call, skip } = setup(); const a = await join(call, 'A');
  await call(a, 'timer.start'); skip(TREE_MS - 1000);
  assert.equal((await call(a, 'timer.pause')).grew, false);
  skip(9e7); await call(a, 'timer.start'); skip(9e7);
  const t = await call(a, 'timer.get');
  assert.equal(t.trees, 1); assert.equal(t.grew, true); assert.equal(t.running, false);
  assert.equal((await call(a, 'timer.get')).trees, 1);
});

test('forum: anonymous posts reveal nothing, and helpful sends only one sapling', async () => {
  const { call, state } = setup(); const [a, b, c] = [await join(call, 'Lin'), await join(call, 'Zoe'), await join(call, 'Outsider')];
  const ca = await call(a, 'course.create', cd), cb = await call(b, 'course.create', { ...cd, code: 'ec1', school: 'uzh' });
  const { id } = await call(a, 'forum.post', { cid: ca.id, title: 'Lost', anon: true });
  const seen = await call(b, 'forum.list', { cid: cb.id });
  assert.equal(seen.length, 1);
  const s = JSON.stringify([seen, await call(b, 'forum.get', { id })]);
  assert.ok(!s.includes('Lin') && !s.includes(state.tokens[a]));
  await assert.rejects(call(c, 'forum.get', { id }), code('NOT_FOUND'));
  const r = (await call(b, 'forum.reply', { id, body: 'See page two' })).list[0];
  await assert.rejects(call(b, 'forum.helpful', { rid: r.id }), code('FORBIDDEN'));
  await call(a, 'forum.helpful', { rid: r.id }); await call(a, 'forum.helpful', { rid: r.id });
  assert.equal((await call(b, 'me')).saplings, 1);
  const own = (await call(a, 'forum.reply', { id, body: 'Got it' })).list.find(x => x.mine);
  await assert.rejects(call(a, 'forum.helpful', { rid: own.id }), code('FORBIDDEN'));
});

test('blocking an anonymous post does not hide that person\'s named posts', async () => {
  const { call } = setup(); const [a, b] = [await join(call, 'A'), await join(call, 'B')];
  const ca = await call(a, 'course.create', cd), cb = await call(b, 'course.create', cd);
  const x = await call(a, 'forum.post', { cid: ca.id, title: 'Anonymous post', anon: true }); await call(a, 'forum.post', { cid: ca.id, title: 'Named post' });
  await call(b, 'forum.block', { kind: 'post', id: x.id });
  assert.deepEqual((await call(b, 'forum.list', { cid: cb.id })).map(p => p.title), ['Named post']);
});

test('three reports hide a post automatically', async () => {
  const { call } = setup(); const a = await join(call, 'A'), ca = await call(a, 'course.create', cd);
  const { id } = await call(a, 'forum.post', { cid: ca.id, title: 'Spam' }); let last;
  for (const n of ['B', 'C', 'D']) {
    const t = await join(call, n), c = await call(t, 'course.create', cd);
    assert.equal((await call(t, 'forum.list', { cid: c.id })).length, 1);
    await call(t, 'forum.report', { kind: 'post', id }); last = await call(t, 'forum.list', { cid: c.id });
  }
  assert.equal(last.length, 0);
});

test('forest: a private forest cannot be opened or listed', async () => {
  const { call, state } = setup(); const a = await join(call, 'A', { publicForest: false }), b = await join(call, 'B');
  const id = state.tokens[a];
  await assert.rejects(call(b, 'forest.get', { id }), code('NOT_FOUND'));
  assert.ok(!(await call(b, 'forest.list')).some(u => u.id === id));
  assert.equal((await call(a, 'forest.get', { id })).nick, 'A');
});

test('other people\'s slides are off limits; no login, no access; missing AI is explained', async () => {
  const { call } = setup(); const [a, b] = [await join(call, 'A'), await join(call, 'B')];
  const c = await call(a, 'course.create', cd), l = await call(a, 'lesson.add', { cid: c.id, title: 'One', pages });
  await assert.rejects(call(b, 'lesson.get', { id: l.id }), code('NOT_FOUND'));
  await assert.rejects(call('x', 'courses'), code('AUTH'));
  await assert.rejects(call(a, 'lesson.get', { id: '__proto__' }), code('NOT_FOUND'));
  await assert.rejects(call(a, 'lesson.explain', { id: l.id }), code('NO_AI'));
});

test('sample course: no answers before the quiz, and a corrected mistake leaves the list', async () => {
  const { call } = setup(); const a = await join(call, 'A'); const c = await call(a, 'course.sample'); const id = c.lessons[0].id;
  const l = await call(a, 'lesson.get', { id });
  assert.ok(!('answer' in l.quiz[0]) && !('why' in l.quiz[0]));
  const after = await call(a, 'quiz.answer', { id, qid: 's1', choice: 0 });
  assert.equal(after.quiz[0].done.answer, 1);
  const [w] = await call(a, 'wrong.list'); assert.equal(w.fails, 1); assert.ok(!('answer' in w));
  assert.equal((await call(a, 'wrong.answer', { key: w.key, choice: 1 })).right, true);
  assert.equal((await call(a, 'wrong.list')).length, 0);
});

test('deleting an account leaves nothing behind', async () => {
  const { call, state } = setup(); const a = await join(call, 'Leaver'); const uid = state.tokens[a];
  const c = await call(a, 'course.create', cd); await call(a, 'lesson.add', { cid: c.id, title: 'One', pages }); await call(a, 'forum.post', { cid: c.id, title: 'Q' });
  await call(a, 'me.delete'); assert.ok(!JSON.stringify(state).includes(uid));
});

test('AI: whole flow, rewrite when a fact is missing, retry on bad format, daily limit', async () => {
  let stories = 0, explains = 0; const seen = [];
  const pt = n => ({ title: 'Point ' + n, page: n, body: 'b', key: 'k', trap: 't' });
  const reply = p => {
    if (p.includes('"points"')) return ++explains === 1 ? 'not JSON' : '```json\n' + JSON.stringify({ points: [pt(1), pt(2), pt(99)] }) + '\n```';
    if (p.includes('"questions"')) return JSON.stringify({ questions: Array.from({ length: 5 }, (_, i) => ({ q: 'Q' + i, options: ['a', 'b', 'c', 'd'], answer: 2, why: 'w', topic: 't', page: 1, level: 'apply' })) });
    if (p.includes('"card"')) return '{"card":["one","two"],"trap":"wrong"}';
    if (p.includes('"stated"')) return JSON.stringify({ stated: [true, stories > 1] });
    if (p.includes('"story"')) { stories++; return '{"story":"Once"}'; }
    return '{"text":"Answer","pages":[2,50]}';
  };
  const ai = createAI({ GEMINI_API_KEY: 'k' }, async (url, o) => { const b = JSON.parse(o.body); seen.push(b); return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: reply(b.contents[0].parts[0].text) }] } }] })); });
  const { call } = setup(ai); const a = await join(call, 'A'); const c = await call(a, 'course.create', cd); const { id } = await call(a, 'lesson.add', { cid: c.id, title: 'One', pages });
  assert.equal((await call(a, 'lesson.explain', { id })).points.length, 2);
  assert.deepEqual((await call(a, 'lesson.ask', { id, q: '?', image: 'data:image/png;base64,AAAA' })).chat[0].pages, [2]);
  assert.ok(seen.at(-1).contents[0].parts[0].text.includes('Do not reveal the final answer')); assert.equal(seen.at(-1).contents[0].parts[1].inline_data.data, 'AAAA');
  const s = (await call(a, 'lesson.story', { id, point: 0, world: 'Sports' })).story; assert.equal(stories, 2); assert.equal(s.checked, true);
  const q = await call(a, 'quiz.make', { id }); assert.equal(q.quiz.length, 5);
  await call(a, 'quiz.answer', { id, qid: q.quiz[0].id, choice: 0 }); await call(a, 'quiz.make', { id, again: true });
  assert.equal((await call(a, 'wrong.list'))[0].q, 'Q0');
  await call(a, 'lesson.ask', { id, q: '?' }); await assert.rejects(call(a, 'lesson.ask', { id, q: '?' }), code('LIMIT'));
});

test('AI: format for compatible services', async () => {
  let got; const ai = createAI({ AI_BASE_URL: 'https://x/v1/', AI_API_KEY: 'k', AI_MODEL: 'm' }, async (u, o) => { got = [u, JSON.parse(o.body)]; return new Response(JSON.stringify({ choices: [{ message: { content: '{"text":"Good","pages":[]}' } }] })); });
  const r = await ai.answer({ title: 't', pages: [{ n: 1, text: 'x' }], chat: [] }, { explainLang: 'English' }, { question: 'q' });
  assert.equal(r.text, 'Good'); assert.equal(got[0], 'https://x/v1/chat/completions'); assert.equal(got[1].model, 'm');
});

test('UU: common questions use data, the rest goes to AI, and other people\'s slides never leak in', async () => {
  let got; const ai = { helper: async x => { got = x; return { a: 'Sure', go: null }; } };
  const { call, state } = setup(ai); const [a, b] = [await join(call, 'A'), await join(call, 'B')];
  const ca = await call(a, 'course.create', cd), l = await call(a, 'lesson.add', { cid: ca.id, title: 'One', pages });
  assert.equal((await call(a, 'elf.ask', { q: 'What should I study next?' })).list[0].go.to, `lesson-${l.id}`); assert.equal(got, undefined);
  await call(a, 'elf.ask', { q: 'Just chatting', lid: l.id, page: 1 }); assert.equal(got.lesson.id, l.id); assert.equal(got.history.length, 1);
  await call(b, 'elf.ask', { q: 'Hello', lid: l.id }); assert.equal(got.lesson, null);
  const uid = state.tokens[a]; await call(a, 'me.delete'); assert.ok(!state.elf[uid]);
  const plain = setup(); const c = await join(plain.call, 'C'); assert.match((await plain.call(c, 'elf.ask', { q: 'What is quantum mechanics' })).list[0].a, /need AI/);
});

test('UU: AI may only link to allowed pages', async () => {
  const mk = go => createAI({ AI_BASE_URL: 'https://x', AI_API_KEY: 'k', AI_MODEL: 'm' }, async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ text: 'Good', go }) } }] })));
  const x = { question: 'q', lesson: null, page: null, courses: [], weak: [], history: [] };
  assert.equal((await mk('https://bad').helper(x)).go, null); assert.equal((await mk('wrong').helper(x)).go.to, 'wrong');
});

test('sprites grow with progress (none, some, half, all) and announce it once', async () => {
  const { call, state } = setup(); const a = await join(call, 'A'); const s = await call(a, 'course.sample'), id = s.lessons[0].id, at = async () => (await call(a, 'course.get', { id: s.id }));
  assert.equal(s.stage, 0); assert.equal(s.evolved, null);
  await call(a, 'quiz.answer', { id, qid: 's1', choice: 1 }); assert.deepEqual((await at()).evolved, { from: 0, to: 1 });
  await call(a, 'course.seen', { id: s.id }); assert.equal((await at()).evolved, null);
  await call(a, 'quiz.answer', { id, qid: 's2', choice: 1 }); await call(a, 'quiz.answer', { id, qid: 's3', choice: 1 }); assert.equal((await at()).stage, 2);
  await call(a, 'quiz.answer', { id, qid: 's4', choice: 1 }); await call(a, 'quiz.answer', { id, qid: 's5', choice: 1 }); assert.equal((await at()).stage, 3);
  const c = await call(a, 'course.create', { ...cd, planned: 2 }), l = await call(a, 'lesson.add', { cid: c.id, title: 'One', pages });
  state.lessons[l.id].points = [{}]; assert.equal((await call(a, 'course.get', { id: c.id })).progress, .15);
  assert.equal((await call(a, 'course.update', { id: c.id, planned: 10 })).planned, 10); await assert.rejects(call(a, 'course.update', { id: c.id, planned: 0.5 }), code('INPUT'));
});

test('semesters follow the date', async () => {
  const { terms } = await import('../public/lists.mjs');
  assert.deepEqual(terms(new Date(2026, 11, 28)), ['Autumn 2026', 'Spring 2027', 'Autumn 2027', 'Spring 2028']); assert.equal(terms(new Date(2027, 0, 9))[0], 'Autumn 2026'); assert.equal(terms(new Date(2027, 2, 9))[0], 'Spring 2027');
});

test('rating: one per person, changeable, removed with the account', async () => {
  const { call } = setup(); const a = await join(call, 'A'), b = await join(call, 'B');
  await call(a, 'rate.set', { stars: 2 }); await call(a, 'rate.set', { stars: 4 }); assert.deepEqual(await call(b, 'rate.set', { stars: 5 }), { mine: 5, count: 2, average: 4.5 });
  await assert.rejects(call(a, 'rate.set', { stars: 6 }), code('INPUT')); await call(b, 'me.delete'); assert.deepEqual(await call(a, 'rate.get'), { mine: 4, count: 1, average: 4 });
});

test('locales: same placeholders on both sides, and every language covers the same texts', async () => {
  const de = (await import('../public/locales/de.mjs')).WORDS, zh = (await import('../public/locales/zh.mjs')).WORDS;
  const marks = s => [...new Set(s.match(/\{\d/g) || [])].sort().join();
  for (const w of [de, zh]) for (const [k, v] of Object.entries(w)) assert.equal(marks(v), marks(k), k);
  const same = new Set(['UniUU', 'UU', 'Timer', 'Baby', 'Quiz', 'Nickname', 'Semester', 'Start', 'Details (optional)', 'Underfitting', 'Overfitting', 'Semesters', 'Password', 'USI Università della Svizzera italiana']);
  assert.deepEqual(Object.keys(zh).filter(k => !(k in de) && !same.has(k) && !zh[k].startsWith(k) && !/^[\s{}\d,:]+$/.test(k)), []);
});

test('UU: explaining a page reuses an existing explanation, otherwise asks AI', async () => {
  let got = 0; const ai = { helper: async x => { got++; assert.equal(x.page, 6); return { a: 'Sure', go: null }; } };
  const { call } = setup(ai); const a = await join(call, 'A'), lid = (await call(a, 'course.sample')).lessons[0].id;
  assert.match((await call(a, 'elf.ask', { q: 'Explain page 3', lid, page: 3, slide: true })).list[0].a, /Remember: /); assert.equal(got, 0);
  await call(a, 'elf.ask', { q: 'Explain page 6', lid, page: 6, slide: true }); assert.equal(got, 1);
});

test('semesters: different spellings end up in the same column, in order', async () => {
  const { termOf } = await import('../public/lists.mjs'); const n = s => termOf(s).name;
  assert.equal(n('2026fall'), 'Autumn 2026'); assert.equal(n('HS26'), 'Autumn 2026'); assert.equal(n('Fr\u00fchling 2026'), 'Spring 2026'); assert.equal(n('Block A'), 'Block A');
  assert.ok(termOf('Autumn 2025').order < termOf('Spring 2026').order && termOf('Spring 2026').order < termOf('Autumn 2026').order);
});

test('login: same account on a second device, wrong passwords are refused and slowed down', async () => {
  const state = emptyState(); let t = 1e12; const call = createCore({ state, auth, now: () => t }); const a = await join(call, 'A'), b = await join(call, 'B');
  await call(a, 'me.login', { name: 'Owl66', password: 'correct horse' }); assert.ok(!JSON.stringify(state).includes('correct horse'));
  await assert.rejects(call(b, 'me.login', { name: 'owl66', password: 'another one' }), code('INPUT')); await assert.rejects(call(a, 'me.login', { name: 'Owl66', password: 'new password', old: 'nope' }), code('INPUT'));
  const { token } = await call(null, 'login', { name: 'OWL66', password: 'correct horse' }); assert.equal((await call(token, 'me')).nick, 'A');
  for (let i = 0; i < 6; i++) await assert.rejects(call(null, 'login', { name: 'owl66', password: 'x' }), code('INPUT'));
  await assert.rejects(call(null, 'login', { name: 'owl66', password: 'correct horse' }), code('LIMIT')); t += 700000; assert.ok((await call(null, 'login', { name: 'owl66', password: 'correct horse' })).token);
  await call(token, 'me.logout'); await assert.rejects(call(token, 'me'), code('AUTH')); assert.equal((await call(a, 'forest.list')).some(u => 'login' in u), false);
});

test('notes: newest page wins, other people have no access, bad data is refused', async () => {
  const { call, state } = setup(); const a = await join(call, 'A'), b = await join(call, 'B'), lid = (await call(a, 'course.sample')).lessons[0].id, s = [{ t: 'pen', c: '#24408e', p: [.1, .2, .5] }];
  await call(a, 'ink.set', { lid, pages: { 'slides:1': [200, s], 'text:2': [200, 'hello'] } }); await call(a, 'ink.set', { lid, pages: { 'text:2': [100, 'old'], 'text:3': [100, 'new page'] } });
  const got = await call(a, 'ink.get', { lid }); assert.equal(got['text:2'][1], 'hello'); assert.equal(got['text:3'][1], 'new page'); assert.deepEqual(got['slides:1'][1], s);
  await assert.rejects(call(b, 'ink.get', { lid }), code('NOT_FOUND')); await assert.rejects(call(a, 'ink.set', { lid, pages: { 'slides:1': [300, [{ t: 'pen', c: 'url(x)', p: [1] }]] } }), code('INPUT')); await assert.rejects(call(a, 'ink.set', { lid, pages: { '__proto__:1': [1, 'x'] } }), code('INPUT'));
  await call(a, 'me.delete'); assert.equal(Object.keys(state.ink).length, 0);
});

test('Supabase: only changed rows are sent, deletions too, and everything comes back', async () => {
  const db = new Map(); let log = [];
  const fetchFn = async (u, o = {}) => { const q = new URL(u); assert.equal(o.headers.apikey, 'k'); log.push(o.method || 'GET');
    if (!o.method) { const from = +q.searchParams.get('offset'); return new Response(JSON.stringify([...db.values()].slice(from, from + 5))); }
    if (o.method === 'POST') { const rows = JSON.parse(o.body); log.push(rows.length); for (const r of rows) db.set(r.kind + r.id, r); return new Response(null, { status: 201 }); }
    const kind = q.searchParams.get('kind').slice(3); for (const m of q.searchParams.get('id').matchAll(/"([^"]+)"/g)) db.delete(kind + m[1]); return new Response(null, { status: 204 }); };
  const open = () => supabaseStore({ url: 'https://x.supabase.co/', key: 'k', empty: emptyState, fetchFn, pause: 1 });
  const one = await open(), call = createCore({ state: one.state, save: one.save }); const a = await join(call, 'A'); await call(a, 'course.sample'); await call(a, 'me'); log = []; await call(a, 'me.update', { nick: 'Zoe' }); assert.deepEqual(log, ['POST', 1]); log = []; await call(a, 'courses'); assert.deepEqual(log, []);
  const two = await open(), again = createCore({ state: two.state, save: two.save }); assert.equal((await again(a, 'me')).nick, 'Zoe'); assert.equal((await again(a, 'courses')).length, 1);
  await again(a, 'me.delete'); const three = await open(); assert.ok(!JSON.stringify(three.state).includes('Zoe')); assert.equal(Object.keys(three.state.tokens).length, 0);
  await assert.rejects(supabaseStore({ url: 'https://x', key: 'k', empty: emptyState, pause: 1, fetchFn: async () => new Response('no table', { status: 404 }) }), /404/);
});
