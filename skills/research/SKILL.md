---
name: research
description: Investigate a question against high-trust primary sources and capture the findings as a Markdown file in the repo. Use when the user wants a topic researched, docs or API facts gathered, or reading legwork delegated to a background agent.
---

Spin up a **background agent** to do the research, so you keep working while it reads.

Its job:

1. Identify primary sources: official documentation, provider blogs, arXiv papers, API reference pages, model cards.
2. Use `web_search` to locate relevant pages, then `web_extract` to retrieve content (markdown) for each source.
3. Extract key facts: model name, context length, speed, pricing, quality benchmarks, supported features, and any notable limitations.
4. Cross‑check each fact with at least one independent source; discard claims that appear only in secondary summaries.
5. Write findings to a single Markdown file, using tables for comparative data and bullet points for notes, and include inline citations (URL in parentheses) for every claim. Create the file in your first tool calls and update it after each source, so an interruption doesn't lose what you found.

6. For LLM benchmarking, use BenchLM.ai: fetch CSV via `https://benchlm.ai/api/data/benchmarks?model=<model>&format=csv` and extract category scores (Agentic, Coding, Reasoning, Knowledge). Cross‑check with provider blogs or model cards.

7. When reporting speed, prefer independent measurements (e.g., BenchLM’s tok/s) over vendor‑claimed numbers.

8. Always include context window, input/output cost per million tokens, and cached‑input discount if available.
9. Save the file to `docs/research/<slug>.md` — always that folder, never "a sensible location". Add a `YYYY-MM-DD-` prefix when the note records a dated investigation, and use a kebab-case slug that names the question (the project's `docs/agents/naming.md` wins if it defines a different home).
10. After writing, verify the file exists and contains the expected sections; if anything is missing, repeat extraction for the missing pieces.

Pitfalls:
- Relying solely on a single article or blog post can propagate inaccuracies; always trace back to the original source (provider’s docs, model card, or peer‑reviewed paper).
- Forgetting to cache extracted content leads to repeated network calls; save extracted markdown to a temporary file and reuse it when possible.
- Omitting price or context details makes comparisons unusable; ensure each model entry includes input/output cost per million tokens, context window, and typical speed.
- Using vague qualifiers like “fast” or “cheap” without numbers reduces usefulness; replace with concrete metrics (tokens/sec, $/1M tokens).
- Not citing sources makes the research unactionable; every bullet or table cell must have a reference URL.
- Do not trust vendor‑claimed speed or pricing without verifying via independent sources such as BenchLM or Artificial Analysis.
