---
name: research
description: Investigate a question against high-trust primary sources and capture the findings as a Markdown file in the repo. Use when the user wants a topic researched, docs or API facts gathered, or reading legwork delegated to a background agent.
---

Spin up a **background agent** to do the research, so you keep working while it reads. Start it with a fresh context window.

Its job:

**Narrow the question first.** One API, one behaviour, one version claim. A broad topic comes back shallow. Split it into answerable questions before spawning.

1. Investigate the question against **primary sources**: official documentation, source code, specifications, first-party APIs, and first-party release notes. Follow every claim back to the source that owns it.
2. **Cross-check** each important fact against a second independent source. Discard claims that appear only in secondary summaries.
3. Write the findings to a single Markdown file, citing the source URL for every claim. Create the file in your first tool calls and update it after each source, so an interruption loses nothing.
4. Save it where the repo already keeps such notes. Match the existing convention. If there is none, write to `docs/research/<slug>.md` with a kebab-case slug that names the question. A project's `docs/agents/naming.md` wins over both.
5. After writing, verify the file exists and contains the expected sections. Re-run extraction for anything missing.

The spawned agent does the work itself. It must not spawn another research agent. Nested research runs duplicate the effort and cost.

Pitfalls:

- Relying on one article or blog post propagates inaccuracies. Trace each fact to the original source.
- Vague qualifiers ("fast", "cheap", "recent") are unusable. Replace them with numbers, versions, or dates.
- Vendor claims are marketing, not evidence. Confirm them independently or label them as vendor-reported.
- An uncited bullet makes the whole note unactionable. Every claim gets a reference.
- Docs drift. Record the version or date of each source, and check it still describes the thing you name.
- Research notes go stale. Date each note and link it from the spec, issue, or plan that used it. A dead note left in the repo becomes false context.
- There is no allowlist of trusted domains. Check two or three citations yourself. If they land on a summary of the thing rather than the thing, the run failed.

## If the question is an LLM model comparison

Apply the rules above, plus:

- BenchLM.ai has category scores (Agentic, Coding, Reasoning, Knowledge): `https://benchlm.ai/api/data/benchmarks?model=<model>&format=csv`
- Always include context window, input/output cost per million tokens, cached-input discount, and measured tokens/sec.
- Prefer independent speed measurements over vendor numbers.
