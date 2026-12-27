# v-babysit-pr-and-merge — Station V (Babysit PR & Merge)

> Full station map: [`docs/issue-to-pr-skill-workflow.md`](../../docs/issue-to-pr-skill-workflow.md).

Sits on the PR through comment triage and CI checks — Station IV's
pre-push review plus a delta check (or an agent review when needed) is the
review coverage — triages every comment ACCEPT/REJECT, then squash-merges on
green CI. Zero human in the loop.

> Agent contract: [`SKILL.md`](./SKILL.md) (source of truth).
> Multi-PR order: [`references/multi-pr-pipelining.md`](./references/multi-pr-pipelining.md).

## Pipeline position

- **Station:** V of VI.
- **Previous:** `iv-review-build-and-pr` (Review & Ship).
- **Next:** `vi-close-pipeline` (Close Pipeline).

## When to use / when not

| Use when | Don't use when |
|---|---|
| PR just opened and needs review coverage and CI checks to merge | No PR yet — unpushed branch → `iv-review-build-and-pr` first |
| Review comments arrived on an open PR | No PR exists → Station IV opens it |
| Confirming zero unhandled blocking feedback before merge | Work already merged → `vi-close-pipeline` |

## How it works (short)

1. Ensures the PR exists (delegates opening to Station IV if needed).
2. Confirms review coverage: Station IV's pre-push review evidence + a
   lightweight delta check; runs an agent `code-reviewer` review when the PR
   did not come through Station IV or new commits landed after its gate.
3. Extracts comments, triages **ACCEPT** (Type A/B fixes) vs **REJECT**
   (with reasoned reply + thread resolve) — exactly one focused round,
   one batch commit + push.
4. Merges (squash) on green CI, dismisses a stale `CHANGES_REQUESTED` with
   a written rationale when it blocks, and resets the local checkout to base.
   Reports triage + what was fixed (product location per item) — see the
   contracts in `SKILL.md`. Never claims a clean pass when coverage did not run.

## Files in this folder

| Path | What it is |
|---|---|
| `SKILL.md` | Agent contract (review coverage, triage, merge rules, output contracts). |
| `references/review-loop.md` | Step 0 ship handshake + Step 1 review coverage check. |
| `references/triage-and-apply.md` | Step 2 extraction/triage, Step 3 late rejections, Step 4 code application and thread replies. |
| `references/merge-and-reset.md` | Step 5 CI gate and merge, Step 5b post-merge local reset (merged branch local + remote, hosting worktree teardown, `[gone]`-upstream sweep, base sync). |
| `references/multi-pr-pipelining.md` | Priority order + pipelining rules for multiple open PRs. |
| `evals/evals.json` | Eval set for the station. |

## Quality bar

One review round, every thread resolved with a reason, targeted tests
green after fixes, merge only on green CI — and the checkout ends back on base.

## Example

```bash
/v-babysit-pr-and-merge 123
# → checks PR #123 review coverage and CI, triages comments, applies fixes,
#   squash-merges on green, hands off to /vi-close-pipeline
```
