## The Review Loop - Step 0 (ship handshake) and Step 1 (review coverage)

The station's review loop has three stages. Stage one is here: confirm or delegate the
PR, then confirm the change has review coverage before triage.

> Part of `v-babysit-pr-and-merge` (Station V). Loaded on demand — the station
> contract in `SKILL.md` is the source of truth; this file holds the detail.

### Step 0 — Ship Handshake (PR Found or Delegated to `iv-review-build-and-pr`)

If a PR already exists for the current branch:
1. Find it: `gh pr list --head <branch-name> --state open --json number,title,url` (or `gh pr view` if the number is known).
2. **Acknowledge to the operator which PR was found** — number, title, and URL (e.g. `Found PR #128: <title> — <url>`).
3. Record the PR number and proceed directly to Step 1.

If no PR exists: **do not create it yourself — delegate to `iv-review-build-and-pr`** (its review, type-matched reviewers, test gate, and PR standards apply). Invoke `iv-review-build-and-pr`, let it push and open the PR, then resume this skill at Step 1 with the newly created PR.

`iv-review-build-and-pr` handles the pre-flight (base sync, type-matched review, fixes, test gate, push, PR body, and agent-written PR title). Record the PR number and URL.

---

### Step 1 — Review Coverage

There is no third-party review bot to trigger or wait for. Review coverage comes from Station IV's pre-push review and a lightweight delta check:

1. **Reuse Station IV's review when the PR came through `iv-review-build-and-pr`:**
   - Pull Station IV's recorded review findings (the review report / fix commit history: `fix(review): address review feedback` commits, `gh pr view <pr-number> --json commits`), and treat them as the review evidence for this round.
   - Run a **lightweight delta check**: confirm the pushed diff matches what Station IV reviewed (no commits added after the final gate), re-run the targeted test suite, and spot-check any area Station IV flagged as low-confidence or skipped.
   - Record the coverage line honestly (`Station IV review + delta check`).
2. **Run an agent review when the reuse path does not apply:** the PR did not come through Station IV, or new commits landed after Station IV's gate. Launch the `code-reviewer` subagent with clean context:
   `invoke_subagent(TypeName="code-reviewer", Role="Code Reviewer", Prompt="Perform multi-axis review of PR <pr-number> diff across correctness, readability, architecture, security, and performance. List concrete actionable findings.")`
   - Review across five axes: correctness/logic bugs, edge cases, performance/limits, security/safety, and test coverage.
   - Triage its findings like any other review: critical/major block merge; minor when cheap; trivial/low-value only when touching that code, else declined with reason. Accepted findings join the Step 4 fix commit; rejected findings keep their reason in the posted comment.
   - Post a concise PR comment naming the coverage and the triage outcome (accepted and rejected findings, or a clean pass):
     ```bash
     gh pr comment <pr-number> --body "### Agent Review`n`n- **Diff verified:** <what was checked>`n- **Findings:** <summary or clean pass>"
     ```
   - The agent review lives in this top-level PR comment, not in GitHub review threads. Step 4.4 inline reply/resolve applies only to GitHub review threads.
3. **Then proceed directly to Step 2:** pull current PR comments and reviews via the API. When none exist, record an explicit zero-comments line and advance to the CI gate — never invent a review outcome and never stall waiting for a bot.
