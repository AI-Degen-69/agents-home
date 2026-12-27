#!/usr/bin/env node
// Check that every model in references/models.md still resolves in `opencode models`.
// Usage: node scripts/models-sync.mjs [--check]
//   --check  exit 1 when a listed model disappeared (for CI or a pre-commit hook)
//   --self-test  run the diff assertions
// Zero dependencies. Node >= 18. Reads only; never edits the markdown.
// The pool is edited by hand: a new provider ID is ignored until a row is added.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODELS = path.resolve(HERE, '..', 'references', 'models.md');
const ID = /`([a-z0-9][a-z0-9.-]*\/[a-z0-9][a-z0-9.:~_-]*)`/g;

function live() {
  const out = execSync('opencode models', { encoding: 'utf8' });
  return out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
}

function listed(markdown) {
  const ids = new Set();
  for (const m of markdown.matchAll(ID)) ids.add(m[1]);
  return [...ids];
}

function gone(liveIds, listedIds) {
  const l = new Set(liveIds);
  return listedIds.filter((id) => !l.has(id));
}

function selfTest() {
  const d = gone(['a/x', 'a/y'], ['a/y', 'a/z']);
  if (d.join() !== 'a/z') throw new Error('gone failed: ' + d);
  const ids = listed('`a/x` and `b/c:free` and `not-a-model`');
  if (ids.length !== 2) throw new Error('parse failed: ' + ids);
  console.log('self-test ok');
}

if (process.argv.includes('--self-test')) {
  selfTest();
  process.exit(0);
}

const liveIds = live();
if (!liveIds.length) {
  console.log('opencode models returned no IDs; the provider list is unavailable, not empty');
  console.log('retry the command; no rows were checked');
  process.exit(process.argv.includes('--check') ? 1 : 0);
}
const listedIds = listed(fs.readFileSync(MODELS, 'utf8'));
const missing = gone(liveIds, listedIds);

console.log(`live ${liveIds.length} / listed ${listedIds.length} in pool`);
if (missing.length) {
  console.log(`\nGONE FROM THE PROVIDER (${missing.length})\n` + missing.join('\n'));
  console.log('\ndelete these rows from references/models.md');
  if (process.argv.includes('--check')) process.exit(1);
} else {
  console.log('pool in sync');
}
