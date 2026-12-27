# Coding Standards

Judgment-call rules for this repository (`C:\Users\Tiger\.agents`): skills, docs, graders, and evals.
Mechanical rules live in `scripts/check-all.js` and the skill validator. Put judgment calls here.

## 1. Historical eval outputs are evidence, never rewritten

Files under `evals/iteration-*/` record what an agent actually produced at that time.
Never edit a result file to make a later assertion pass. When a later sweep flags stale names inside
historical output, exclude the snapshot from the sweep or add a dated redaction note beside it.

- **Why:** Rewriting results destroys the evidence that justified the fix.
- **Rule:** Fix the current skill, grader, or living eval file. Leave old result snapshots unchanged.

## 2. Update stale eval assertions to match the current contract

When a deterministic assertion fails, read the skill and its report template first.
If the template or contract changed on purpose, update the assertion to match the current text.
Do not rewrite skill instructions just to satisfy an old regex.

- **Before:** assertion expects `Plan Issue — Station II`, while the shipped template uses `Planned: [#<id> - <title>](<url-issue>)`.
- **After:** assertion checks the current header and the skill keeps its shipped wording.

## 3. Enumerated validator exemptions, never shape guessing

Add exact tokens to `NON_SKILL_TOKENS` or the typed sets in `validate-lib.js` when a token is not a
skill reference (CSS property, ARIA attribute, package, CLI subcommand, data format).
Never exempt every hyphenated token or guess by prefix or shape.

- **Why:** A shape rule hides real typos such as a deleted or misspelled skill name.
- **Rule:** A genuine typo must keep failing validation.

## 4. Change report templates and their grader assertions together

A report template header, section order, or required bullet is a contract consumed by the skill grader.
When the template changes, update the grader assertions in the same change.

- **Why:** Split changes leave the grader checking wording that no longer ships.
- **Rule:** Treat `references/*-template.md`, `SKILL.md` report rules, and `evals/evals.json` as one unit.

## 5. Keep skill bodies within the validator line budget

The body of `SKILL.md` stays at or below 500 lines. Move long examples and reference tables into
`references/` and link them from `SKILL.md`.

- **Why:** Progressive disclosure keeps skill loading cheap and focused.
- **Rule:** Split before trimming essential steps.
