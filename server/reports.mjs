// Lists reported content: npm run reports
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '../data');
const f = path.join(dir, 'db.json');
if (!fs.existsSync(f)) { console.log('No data yet.'); process.exit(); }
const s = JSON.parse(fs.readFileSync(f, 'utf8'));
const by = Map.groupBy ? Map.groupBy(s.reports, r => r.id) : s.reports.reduce((m, r) => m.set(r.id, [...(m.get(r.id) || []), r]), new Map());
if (!by.size) console.log('No reports.');
for (const [id, rs] of by) {
  const x = s.posts[id] || s.replies[id];
  if (!x) continue;
  console.log(`\n${rs.length} report(s)${x.hidden ? ' (hidden automatically)' : ''}  Author: ${s.users[x.uid]?.nick} (${x.uid})\nContent: ${x.title || ''} ${x.body}\nReasons: ${rs.map(r => r.why || 'none given').join('; ')}`);
}
