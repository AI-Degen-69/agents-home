# dual-role-orchestrator — orchestrator and executor in one skill

Two roles. **Orchestrator / Project Lead** reads the repo, shapes the approach, writes the brief, and verifies the return. **Execution / Coding Agent** does the edits, runs the checks, and performs the Git steps.

The workflow, the two modes, and the file map live in `SKILL.md`. This file holds the upkeep commands and the boundaries.

## Maintenance

```powershell
node scripts/models-sync.mjs           # what drifted
node scripts/models-sync.mjs --check   # CI gate; also a .git/hooks/pre-commit hook
node scripts/models-sync.mjs --self-test
node scripts/build-index.mjs           # rebuild references/index.md + graph.json
node scripts/build-index.mjs --check   # CI gate; also a .git/hooks/pre-commit hook

node scripts/repo-triage.js --json     # current repo state in one pass
node scripts/grade.js audit --skill SKILL.md
node scripts/benchlm-snapshot.mjs --usage
```

The inventory is generated from `opencode models` and the harness pickers. Add a model only when the command prints it. Grades stay hand-written in `capability.md`.

`benchlm-snapshot.mjs` needs `BENCHLM_DATA_KEY` in the environment or in the gitignored `.env` beside the skill. Nothing else in the skill depends on it.

## Boundaries

- Reads state, never absorbs another session's changes.
- Deletes nothing without an audit and explicit approval.
- Recommends only models present in the live inventory.
- Never names a model or harness inside a delegated prompt.
