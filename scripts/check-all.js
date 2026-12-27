#!/usr/bin/env node
/**
 * Workspace gate: run every Node test, every skill grader, and both validators.
 * Zero dependencies. Node >= 18.
 *
 *   node scripts/check-all.js
 *
 * Exit codes: 0 = all groups pass; 1 = at least one group failed.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SKILLS = path.join(ROOT, 'skills');

function run(args) {
  return spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(path.relative(ROOT, full).split(path.sep).join('/'));
  }
  return out;
}

let failed = 0;
function ok(message) {
  console.log(`ok   ${message}`);
}
function bad(message, result) {
  failed++;
  console.log(`FAIL ${message}`);
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
}

// 1. Node tests
const tests = walk(SKILLS).filter((file) => file.endsWith('.test.js')).sort();
const testResult = run(['--test', ...tests]);
if (testResult.status === 0) ok(`node tests: ${tests.length} file(s)`);
else bad('node tests', testResult);

// 2. Every grader that has an evals.json
const skills = fs
  .readdirSync(SKILLS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
for (const skill of skills) {
  const grader = path.join(SKILLS, skill, 'scripts', 'grade.js');
  const evals = path.join(SKILLS, skill, 'evals', 'evals.json');
  if (!fs.existsSync(grader) || !fs.existsSync(evals)) continue;
  const result = run([
    grader, 'case',
    '--evals', evals,
    '--skill', path.join(SKILLS, skill, 'SKILL.md'),
  ]);
  if (result.status !== 0) {
    bad(`grader ${skill}`, result);
    continue;
  }
  let summary;
  try {
    summary = JSON.parse(result.stdout);
  } catch {
    bad(`grader ${skill}: unparseable output`, result);
    continue;
  }
  ok(`grader ${skill}: ${summary.static_passed}/${summary.static_assertions} assertions, ${summary.cases} case(s)`);
}

// 3. Validators
const validator = path.join(SKILLS, 'skill-workbench', 'scripts', 'validate.js');
const checks = [
  ['validate skills', [validator, '--all', SKILLS]],
  ['validate docs', [validator, '--docs', path.join(ROOT, 'docs')]],
];
for (const [label, args] of checks) {
  const result = run(args);
  if (result.status !== 0) {
    bad(label, result);
    continue;
  }
  const lastLine = result.stdout.trim().split(/\r?\n/).pop() || '';
  ok(`${label}: ${lastLine.replace(/^\s*→\s*/, '').trim()}`);
}

if (failed) {
  console.log(`\n${failed} check group(s) failed`);
  process.exitCode = 1;
} else {
  console.log('\nAll checks passed');
}
