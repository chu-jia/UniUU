// 查看被举报的内容：npm run reports
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '../data');
const f = path.join(dir, 'db.json');
if (!fs.existsSync(f)) { console.log('还没有数据。'); process.exit(); }
const s = JSON.parse(fs.readFileSync(f, 'utf8'));
const by = Map.groupBy ? Map.groupBy(s.reports, r => r.id) : s.reports.reduce((m, r) => m.set(r.id, [...(m.get(r.id) || []), r]), new Map());
if (!by.size) console.log('没有举报。');
for (const [id, rs] of by) {
  const x = s.posts[id] || s.replies[id];
  if (!x) continue;
  console.log(`\n${rs.length} 次举报${x.hidden ? '（已自动隐藏）' : ''}　作者：${s.users[x.uid]?.nick}（${x.uid}）\n内容：${x.title || ''} ${x.body}\n原因：${rs.map(r => r.why || '未填写').join('；')}`);
}
