// Scan Antigravity conversation databases for real skill invocations.
// Usage: node scripts/scan-antigravity-skills.js [--json]
// Read-only. A skill counts as used when a step payload carries Antigravity's
// SkillMetadata record ("exa.cortex_pb.SkillMetadata" + skill-<name>-file://).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const skillRoot = path.join(os.homedir(), '.agents', 'skills');
const known = new Map(fs.readdirSync(skillRoot, { withFileTypes: true })
  .filter(d => d.isDirectory() || d.isSymbolicLink())
  .map(d => [d.name.toLowerCase(), d.name]));

const roots = ['antigravity', 'antigravity-ide', 'antigravity-cli']
  .map(r => path.join(os.homedir(), '.gemini', r, 'conversations'))
  .filter(p => fs.existsSync(p));

const toBuf = v => v == null ? null : (typeof v === 'string' ? Buffer.from(v, 'utf8') : (v instanceof Uint8Array ? Buffer.from(v.buffer, v.byteOffset, v.byteLength) : Buffer.from(String(v))));
const MARKER = Buffer.from('exa.cortex_pb.SkillMetadata', 'utf8');
const RE = /skill-([a-z0-9:_-]+)-file:\/\//g;

const stats = new Map(); // skill -> { convs: Set, hits, last }
let files = 0, failed = 0, total = 0;

for (const root of roots) {
  const names = fs.readdirSync(root).filter(f => f.endsWith('.db'));
  total += names.length;
  for (const name of names) {
    const file = path.join(root, name);
    let db;
    try { db = new DatabaseSync(file, { readOnly: true }); } catch (e) { failed++; continue; }
    let rows = [];
    try { rows = db.prepare('SELECT step_payload FROM steps').all(); } catch { failed++; try { db.close(); } catch {} continue; }
    const last = fs.statSync(file).mtimeMs;
    for (const r of rows) {
      const buf = toBuf(r.step_payload);
      if (!buf || !buf.includes(MARKER)) continue;
      const text = buf.toString('latin1');
      RE.lastIndex = 0;
      let m;
      while ((m = RE.exec(text))) {
        const skill = known.get(m[1].toLowerCase());
        if (!skill) continue;
        if (!stats.has(skill)) stats.set(skill, { convs: new Set(), hits: 0, last: 0 });
        const s = stats.get(skill);
        s.convs.add(file);
        s.hits++;
        s.last = Math.max(s.last, last);
      }
    }
    db.close();
    files++;
    if (files % 50 === 0) process.stderr.write(`  scanned ${files}/${total}\n`);
  }
}

const out = [...stats.entries()]
  .map(([skill, s]) => ({ skill, convs: s.convs.size, hits: s.hits, last: new Date(s.last).toISOString().slice(0, 10) }))
  .sort((a, b) => b.convs - a.convs || b.hits - a.hits);
const unused = [...known.values()].filter(s => !stats.has(s)).sort();

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ scanned: files, failed, skills: out, unused }, null, 2));
} else {
  console.log(`Antigravity: scanned ${files} conversations (${failed} unreadable) in ${roots.length} stores`);
  console.log(`Used: ${out.length} of ${known.size} skills in .agents/skills\n`);
  for (const r of out) console.log(`${String(r.convs).padStart(4)} conv  ${String(r.hits).padStart(4)} hits  ${r.last}  ${r.skill}`);
  console.log(`\nNever invoked (${unused.length}): ${unused.join(', ')}`);
}
