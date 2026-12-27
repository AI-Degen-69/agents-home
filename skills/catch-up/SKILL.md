---
name: catch-up
description: Rebuild the state of work when the user says "catch up" or "catch me up". Read this chat, the repo, live jobs, and project docs. Decide if the work is still needed (DROP or CONTINUE). Clean safe stale items, do authorized follow-up actions, then give a short briefing and next steps.
---

# Catch Up

Get the user back into flow. Find where work stopped, what state it is in now, and what to do next.
This skill works on any project. Learn names, paths, and tools from the repo itself.

A "catch up" request authorizes these actions on this thread's own work:
- Close this thread's own PRs and obsolete issues we opened.
- Comment on a teammate's open PR when we close ours in favor of theirs.
- Rebase this thread's branch and push with `--force-with-lease`.
- Stop jobs this task started, by recorded handle only.
- Safe local Git cleanup (step 4).

Never merge or close a teammate's PR or issue. Never force-push `main` or a shared branch. Never stop a shared job or a program that writes project data. Any other action waits for a yes.

## 1. Read this chat first

Start in the current chat window.
- Search earlier messages in this chat for the goal, last actions, open questions, and decisions. Use the history-search tool if present.
- If the chat is empty or new, say so and rely on steps 2 and 3.
- If the user mentions another thread or session, read it when a tool can open it. Otherwise look for its traces in Git, branches, worktrees, and task files.

## 2. Scan the repo and live state

Gather facts. Do not rely on memory or old summaries.
- Git: fetch latest `origin` first. Then check branch, clean or dirty tree, untracked files, recent commits on the local branch and `origin/main`.
- Worktrees: list all. For each, note branch, commit, and dirty files. Do not enter or change another session's worktree unless cleanup is safe.
- Pull requests and issues: open PRs, recent merged PRs, CI state, review state. Use `gh` when the repo is on GitHub.
- Processes: list running jobs that belong to this project. Match the process name, the repo path, or a tool name found in the repo. Do not match generic words like "capture" or "test" across all command lines: that hits browser and system flags. Keep the output short. Record the handle of each job this task started. Do not stop a job here.
- Project docs: read `AGENTS.md` or the README to find the state file, plans, task lists (`tasks/plan.md`, `tasks/todo.md`), and recent outputs. Check whether their claims match live Git, and note staleness. Check the whole state file: an old header can sit above newer entries.
- On Windows, use PowerShell commands.

## 3. Widen, then decide DROP or CONTINUE

If key facts are missing, look deeper: branch diffs, PR comments and checks, the docs index, recent `git log`, worktree status, artifacts by modification time, other reachable chat logs.
Stop when every claim in the briefing has evidence: a commit, PR, file, log line, or process.

Check if the work is still needed against live GitHub and the default branch:
- Was our PR already merged or closed?
- Does the problem still exist on the default branch? Is it fixed, removed, or made obsolete by newer code?
- Is a teammate already further along, with a merged fix or a further-along open PR?
- Is it still important enough for the user's attention?

Choose DROP only when the evidence is clear. Choose CONTINUE when the work is still needed or when the call is close.

## 4. Safe cleanup

Keep the project neat. Run only these without asking. Report each item you removed.
- `git fetch --prune` to drop deleted remote branches.
- `git worktree prune` for missing worktree folders.
- Remove a worktree when it has no changes and its branch is merged into `main`. Then delete that merged local branch.
- Delete a local branch that is merged into `main` and not checked out anywhere. Use `git branch -d`. If the branch was squash-merged, delete it only after a merged PR confirms its head commit, then use `-D`.

Never clean these without a yes:
- Shared jobs, captures, or any program that writes project data.
- Files, logs, data, captures, experiments, artifacts, temp scratch.
- Unmerged branches, dirty worktrees, or worktrees with untracked files.
- Open or closed-unmerged pull requests and issues.
- History rewrites on `main` or a shared branch, pushes to `main`, or a plain force-push without `--force-with-lease`.

## 5. Act on the decision

### If DROP
1. **Close:** Close this thread's open PRs and obsolete issues we opened, with a one-line reason. Never close a teammate's PR or issue. If you close in favor of a teammate's open PR, leave the shared issue open for their PR to close.
2. **Notify:** Comment on the teammate's PR. Say ours (link it) was closed in favor of theirs. Ask them to tell the user directly if theirs will not merge. Follow the repo's comment rules.
3. **Clean up:** Stop task-started jobs and resources strictly by recorded handle. Check the command line before you stop a process. Never stop by port, name, or pattern. Leave shared data and user-owned dirty files untouched, and note them. Run step 4.
4. **Settle:** If every close and comment worked, post a short receipt. If any fail, report the blocker and do not close the thread out.
5. **Hand off to a fresh window:** Tell the user to close this window and start the next thing in a new window. Give a short, ready-to-paste prompt for the new window. Include the project path, the next task, and where to read the current state (state file, branch, open issues).

### If CONTINUE
1. **Check for conflict:** Look at base-branch changes since divergence for conceptual conflicts: changed APIs, invariants, deleted or moved paths. A clean rebase does not prove the code still fits. If the goal holds but the code no longer fits, stop before pushing and name the smallest rewrite in the briefing.
2. **Modernize:** Otherwise rebase onto the freshly fetched base. Use a disposable worktree if the active one has user edits. Never rebase `main` or a shared branch. Verify with `git range-diff`, run focused checks for the touched area, and push with `--force-with-lease` against the pre-rebase head SHA.
3. **No PR yet:** Rebase a clean local branch onto the latest base. Leave dirty edits untouched.
4. **Continue here:** Stay on this thread. Carry on with the proposals and recommendations from the briefing. Ask for a yes before any action outside the allowed list.

## 6. Brief the user

Write for a 15-second scan. Plain words. Short sentences. State uncertainty when facts are missing.
Keep it to about 15 lines:

- **Where things stand:** the DROP or CONTINUE call, and one or two sentences on the goal and current state.
- **Last worked on:** what the chat, recent commits, and open work show was in progress.
- **Cleanup done:** what was removed or done, or "none".
- **Still open:** blockers, stale items waiting for a yes, docs that disagree with reality.
- **Next step:** one recommendation first, then at most two options. Ask for a yes before actions outside the allowed list.

Do not include commit-by-commit playback or diffs.
- **If DROP:** end by telling the user to close this window and start in a fresh one. Give the copy-paste prompt for the new window.
- **If CONTINUE:** end with the recommendation. Wait for the user's yes, then continue on this thread.
