#!/usr/bin/env node
// Build references/index.md and references/graph.json from models.md + capability.md.
// Usage: node scripts/build-index.mjs           write both files
//        node scripts/build-index.mjs --check   exit 1 when either file is stale
// Zero dependencies. Reads the two source files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REF = path.resolve(HERE, '..', 'references');
const INDEX = path.join(REF, 'index.md');
const GRAPH = path.join(REF, 'graph.json');

const read = (f) => fs.readFileSync(path.join(REF, f), 'utf8');
const isRow = (l) => l.trim().startsWith('|') && !/^\|[\s:|-]+\|$/.test(l.trim());
const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
const plain = (s) => s.replace(/`/g, '').replace(/\*\*/g, '').trim();
const ID = /^[A-Z]{2}-\d+$/;
const allIds = (s = '') => s.match(/[A-Z]{2}-\d+/g) || [];

function walk(md, onRow) {
  let h2 = '', h3 = '';
  for (const line of md.split(/\r?\n/)) {
    const a = line.match(/^## (.+)/); if (a) { h2 = a[1].trim(); h3 = ''; continue; }
    const b = line.match(/^### (.+)/); if (b) { h3 = b[1].trim(); continue; }
    if (isRow(line)) onRow(cells(line), h2, h3);
  }
}

function parseModels(md) {
  const out = [];
  walk(md, (c, h2, h3) => {
    if (!ID.test(c[0])) return;
    const id = c[0];
    if (h2 === 'Antigravity') {
      out.push({ id, name: plain(c[1]), harness: 'Antigravity', effort: plain(c[2]), plan: plain(c[3]), note: plain(c[4] || '') });
    } else if (h2 === 'Freebuff') {
      out.push({ id, name: plain(c[1]), harness: 'Freebuff', effort: `${plain(c[2])} h`, plan: '', note: plain(c[3] || '') });
    } else if (h2 === 'OpenCode') {
      const provider = (h3.match(/`([^`/]+)\//) || [, 'opencode'])[1];
      const name = plain(c[1]);
      const entry = { id, name, harness: provider === 'opencode' ? 'OpenCode' : provider, effort: '', plan: '', note: '' };
      if (provider === 'opencode') { entry.effort = plain(c[2]); entry.note = plain(c[3] || ''); }
      else if (provider === 'openrouter') { entry.grade = plain(c[2]); entry.note = plain(c[3] || ''); }
      else { entry.note = plain(c[2] || ''); }
      out.push(entry);
    }
  });
  return out;
}

function parseEvidence(md) {
  const map = new Map();
  walk(md, (c, h2, h3) => {
    if (h3 !== 'Evidence' || !ID.test(c[0]) || !/^[SABCD]\+?$/.test(c[2])) return;
    map.set(c[0], { name: plain(c[1]), grade: plain(c[2]), note: plain(c[3]), source: plain(c[4] || '') });
  });
  return map;
}

function parseMatrix(md) {
  const rows = [];
  let inMatrix = false;
  for (const line of md.split(/\r?\n/)) {
    if (line.startsWith('## ')) inMatrix = line.startsWith('## Task-class matrix');
    if (!inMatrix || !isRow(line)) continue;
    const c = cells(line);
    if (c[0] === 'Task class' || !c[1]) continue;
    rows.push({ task: plain(c[0]), grade: plain(c[1]), harness: plain(c[2]), earned: plain(c[3]) });
  }
  return rows;
}

function parseOrchestrator(md, models) {
  const norm = (s) => s.toLowerCase().replace(/\(.*?\)/g, '').split(/[—–]/)[0].replace(/\s+/g, ' ').trim();
  const byName = new Map(models.map((m) => [norm(m.name), m.id]));
  const roles = {};
  walk(md, (c, h2, h3) => {
    if (h2 !== 'Antigravity' || !/Orchestrator/.test(h3)) return;
    if (c[0] !== 'Planner' && c[0] !== 'Executor') return;
    const names = (c[2] || c[1] || '').split(',').map(norm);
    roles[c[0].toLowerCase()] = names.map((n) => byName.get(n)).filter(Boolean);
  });
  return roles;
}

const models = parseModels(read('models.md'));
const evidence = parseEvidence(read('capability.md'));
const matrix = parseMatrix(read('capability.md'));
const roles = parseOrchestrator(read('capability.md'), models);

// The two files must describe the same roster. A row in one and not the other is drift.
const modelIds = new Set(models.map((m) => m.id));
const missing = models.map((m) => m.id).filter((id) => !evidence.has(id));
const orphans = [...evidence.keys()].filter((id) => !modelIds.has(id));
if (missing.length || orphans.length) {
  if (missing.length) console.log('missing grade row: ' + missing.join(', '));
  if (orphans.length) console.log('grade for unknown model: ' + orphans.join(', '));
  console.log('fix capability.md or models.md so both list the same IDs');
  process.exit(1);
}

const family = (m) => {
  const s = `${m.id} ${m.name}`.toLowerCase();
  if (s.includes('gemini')) return 'gemini';
  if (s.includes('claude') || s.includes('gpt') || s.includes('oss')) return 'claude-gpt';
  return null;
};

const nodes = [];
const edges = [];
for (const m of models) {
  const e = evidence.get(m.id) || {};
  nodes.push({
    id: m.id, kind: 'model', name: e.name || m.name || m.id, harness: m.harness,
    grade: e.grade || m.grade || null, effort: m.effort || '', plan: m.plan || '',
    status: 'live', note: e.note || m.note || '',
  });
  if (m.harness === 'Antigravity') {
    const bucket = family(m);
    if (bucket) edges.push({ from: m.id, to: `BUCKET:${bucket}`, type: 'shares-quota' });
  }
}
for (const b of ['gemini', 'claude-gpt']) {
  nodes.push({ id: `BUCKET:${b}`, kind: 'bucket', name: `${b} quota` });
}
if (roles.planner || roles.executor) {
  nodes.push({ id: 'ORCH', kind: 'orchestrator', name: 'Antigravity Orchestrator' });
  for (const id of roles.planner || []) edges.push({ from: 'ORCH', to: id, type: 'planner' });
  for (const id of roles.executor || []) edges.push({ from: 'ORCH', to: id, type: 'executor' });
}
const tasks = new Map();
for (const r of matrix) {
  const key = `${r.task} · ${r.harness}`;
  const t = { ...r, ids: allIds(r.earned) };
  tasks.set(key, t);
  const tid = `TASK:${key}`;
  if (t.ids.length) nodes.push({ id: tid, kind: 'task-class', name: t.task, harness: t.harness, required: t.grade });
  for (const id of t.ids) edges.push({ from: tid, to: id, type: 'earned-by' });
}

const byId = (a, b) => {
  const pa = a.id.split('-')[0], pb = b.id.split('-')[0];
  if (pa !== pb) return pa < pb ? -1 : 1;
  return Number(a.id.split('-')[1]) - Number(b.id.split('-')[1]);
};
const HARNESS = { inception: 'Inception', openrouter: 'OpenRouter' };
const harnessName = (h) => HARNESS[h] || h;
nodes.sort(byId);
edges.sort((a, b) => `${a.from}${a.to}${a.type}`.localeCompare(`${b.from}${b.to}${b.type}`));
const graph = { source: 'models.md + capability.md', nodes, edges };

const live = nodes.filter((n) => n.kind === 'model' && n.status === 'live');
const harn = [...new Set(live.map((n) => n.harness))];
const best = (list) => ['S+', 'S', 'A', 'B', 'C', 'D'].find((g) => list.some((n) => n.grade === g)) || '—';
const lines = [];
lines.push('# Model index', '');
lines.push('Generated by `scripts/build-index.mjs` from `models.md` and `capability.md`. Do not edit.', '');
lines.push('Start here:');
lines.push('- A model for a kind of work → [Task classes](#task-classes)');
lines.push('- Grade and evidence for an ID → [Models](#models), then grep the ID in `capability.md`');
lines.push('- Whether an ID is still routed → `models.md`');
lines.push('- Relationships and quota buckets → `graph.json`', '');
lines.push('## Task classes', '');
lines.push('| Task | Required | Harness | Models |');
lines.push('| --- | --- | --- | --- |');
for (const [, t] of tasks) {
  lines.push(`| ${t.task} | ${t.grade} | ${harnessName(t.harness)} | ${t.ids.join(' · ') || 'none'} |`);
}
lines.push('', '## Harnesses', '', '| Harness | Live | Graded | Best |', '| --- | --- | --- | --- |');
for (const h of harn) {
  const list = live.filter((n) => n.harness === h);
  lines.push(`| ${harnessName(h)} | ${list.length} | ${list.filter((n) => n.grade).length} | ${best(list)} |`);
}
lines.push('', '## Models', '', '| ID | Model | Grade | Harness | Effort | Plan |', '| --- | --- | --- | --- | --- | --- |');
for (const n of live) {
  lines.push(`| ${n.id} | ${n.name} | ${n.grade || '—'} | ${harnessName(n.harness)} | ${n.effort || '—'} | ${n.plan || '—'} |`);
}

const indexPath = INDEX;
const graphPath = GRAPH;
const indexText = lines.join('\n');
const graphText = JSON.stringify(graph, null, 2) + '\n';

if (process.argv.includes('--check')) {
  let bad = 0;
  for (const [p, want] of [[indexPath, indexText], [graphPath, graphText]]) {
    const have = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
    if (have !== want) { console.log(`stale: ${path.relative(process.cwd(), p)}`); bad++; }
  }
  if (bad) { console.log('run: node scripts/build-index.mjs'); process.exit(1); }
  console.log(`index in sync (${nodes.length} nodes, ${edges.length} edges)`);
} else {
  fs.writeFileSync(indexPath, indexText);
  fs.writeFileSync(graphPath, graphText);
  console.log(`wrote index.md and graph.json (${nodes.length} nodes, ${edges.length} edges)`);
}
