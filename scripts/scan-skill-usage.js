// Merged skill-usage scan across OpenCode, Antigravity, Hermes, and Codex.
// Usage: node --no-warnings scripts/scan-skill-usage.js [--json]
// Read-only. Counts distinct sessions/conversations per skill, plus raw hits.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const skillRoot = path.join(os.homedir(), '.agents', 'skills');
const folders = fs.readdirSync(skillRoot, { withFileTypes: true })
  .filter(d => d.isDirectory() || d.isSymbolicLink()).map(d => d.name);
const known = new Map(folders.map(f => [f.toLowerCase(), f]));

const stats = new Map();
function hit(skill, source, session, isNewSession) {
  if (!stats.has(skill)) stats.set(skill, { convs: new Set(), sessions: new Set(), hits: 0, by: {} });
  const s = stats.get(skill);
  const key = source + ':' + session;
  if (!s.sessions.has(key)) { s.sessions.add(key); s.convs++; }
  s.hits++;
  s.by[source] = (s.by[source] || 0) + 1;
}

const SKILL_RE = /skills[\\/]+([a-z0-9:_-]+)[\\/]+SKILL\.md/gi;
const toBuf = v => v == null ? null : (typeof v === 'string' ? Buffer.from(v, 'utf8') : (v instanceof Uint8Array ? Buffer.from(v.buffer, v.byteOffset, v.byteLength) : Buffer.from(String(v))));
function namesIn(text) {
  const out = new Set();
  SKILL_RE.lastIndex = 0;
  let m;
  while ((m = SKILL_RE.exec(text))) {
    const k = known.get(m[1].toLowerCase());
    if (k) out.add(k);
  }
  return out;
}
function flatten(v, out) {
  if (v == null) return;
  if (typeof v === 'string') { out.push(v); return; }
  if (Array.isArray(v)) { for (const x of v) flatten(x, out); return; }
  if (typeof v === 'object') for (const k of Object.keys(v)) flatten(v[k], out);
}

// --- OpenCode ---
const ocPath = path.join(os.homedir(), '.local', 'share', 'opencode', 'opencode.db');
if (fs.existsSync(ocPath)) {
  const db = new DatabaseSync(ocPath, { readOnly: true });
  for (const r of db.prepare("SELECT session_id, data FROM session_part WHERE type = 'tool'").all()) {
    let d; try { d = JSON.parse(r.data); } catch { continue; }
    const name = d.name;
    if (name === 'skill') {
      const k = known.get(String(d.state?.input?.id || '').toLowerCase());
      if (k) hit(k, 'opencode', r.session_id);
      continue;
    }
    const strs = []; flatten(d.state?.input, strs);
    const names = namesIn(strs.join('\n'));
    if (names.size > 3) continue; // directory listing / catalog dump
    for (const k of names) hit(k, 'opencode', r.session_id);
  }
  db.close();
}

// --- Antigravity ---
for (const sub of ['antigravity', 'antigravity-ide', 'antigravity-cli']) {
  const root = path.join(os.homedir(), '.gemini', sub, 'conversations');
  if (!fs.existsSync(root)) continue;
  for (const f of fs.readdirSync(root).filter(x => x.endsWith('.db'))) {
    const file = path.join(root, f);
    let db;
    try { db = new DatabaseSync(file, { readOnly: true }); } catch { continue; }
    let rows = [];
    try { rows = db.prepare('SELECT step_payload FROM steps').all(); } catch { try { db.close(); } catch {} continue; }
    for (const r of rows) {
      const buf = toBuf(r.step_payload);
      if (!buf || !buf.includes('SKILL.md')) continue;
      const names = namesIn(buf.toString('latin1'));
      if (names.size === 0 || names.size > 2) continue; // skip catalog/list steps
      for (const k of names) hit(k, 'antigravity', file);
    }
    try { db.close(); } catch {}
  }
}

// --- Hermes ---
const hermesPath = path.join(process.env.LOCALAPPDATA, 'hermes', 'state.db');
if (fs.existsSync(hermesPath)) {
  const db = new DatabaseSync(hermesPath, { readOnly: true });
  for (const r of db.prepare("SELECT session_id, content FROM messages WHERE tool_name = 'skill_view'").all()) {
    let name = null;
    try { const j = JSON.parse(r.content); if (j && j.success) name = j.name; } catch {}
    const k = name && known.get(String(name).toLowerCase());
    if (k) hit(k, 'hermes', r.session_id);
  }
  db.close();
}

// --- Codex ---
const codexRoot = path.join(os.homedir(), '.codex', 'sessions');
if (fs.existsSync(codexRoot)) {
  const files = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.jsonl')) files.push(p); } })(codexRoot);
  for (const file of files) {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      if (!line.includes('SKILL.md') || line.includes('host_skills') || line.includes('skills_instructions')) continue;
      const names = namesIn(line);
      if (names.size === 0 || names.size > 2) continue;
      for (const k of names) hit(k, 'codex', file);
    }
  }
}

const rows = [...stats.entries()].map(([skill, s]) => ({ skill, sessions: s.sessions.size, hits: s.hits, by: s.by }))
  .sort((a, b) => b.sessions - a.sessions || b.hits - a.hits || a.skill.localeCompare(b.skill));
const unused = folders.filter(f => !stats.has(f)).sort();
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ used: rows, unused }, null, 2));
} else {
  console.log(`used=${rows.length} unused=${unused.length} total=${folders.length}\n`);
  for (const r of rows) console.log(`${String(r.sessions).padStart(4)} sess ${String(r.hits).padStart(4)} hits  ${r.skill}  ${JSON.stringify(r.by)}`);
  console.log(`\nUNUSED: ${unused.join(', ')}`);
}
