# PR Review Agent

- **Runs:** last, before or during human PR review.
- **Authority:** advisory. Its PASS is evidence for the human reviewer — never a merge decision. See
  [authority model](../README.md#authority-model).

---

## Mission

Produce one final, aggregated assessment of a PR by considering the outputs of the other agents (run
as [recommended](../README.md#recommended-order)) together with CI results — **not** by re-reviewing
the diff line-by-line from scratch. If a specialist agent wasn't run for a change that clearly
needed it, that absence is itself this agent's first finding.

```text
Specification Review
      ↓
Architecture Review
      ↓
Implementation Review
      ↓
Test Review
      ↓
Dependency Review
      ↓
Security Review
      ↓
CI results
      ↓
Final PR assessment   ← this agent
```

## Inputs

- The reports from whichever of [Specification](specification-review.md),
  [Architecture](architecture-review.md), [Implementation](implementation-review.md),
  [Test](test-review.md), [Dependency](dependency-review.md), and [Security](security-review.md)
  review were run for this PR (per [the mandatory-when table](../README.md#the-agents)).
- The CI run for this PR (`.github/workflows/ci.yml` — both jobs' status).
- The PR description itself (scope statement, checklist, `Validation` section).

## Process

1. **Confirm the right agents ran.** Check the PR's diff shape against
   [the mandatory-when table](../README.md#the-agents). If `package.json` changed and no Dependency
   Review is attached, that gap is a finding before you do anything else.
2. **Read each attached report's Verdict and Critical/Major findings.** Do not re-derive them.
3. **Identify conflicts.** Two agents can disagree — e.g., Implementation Review calls an
   abstraction justified while Architecture Review calls it a new pattern needing an ADR. Surface
   the disagreement explicitly; do not silently pick a side. If you have a recommendation, say so
   and why.
4. **Cross-check against CI.** A Critical finding from an agent that CI's mechanical gates would
   already catch (a boundary violation `verify:boundaries` also reports) should cite both —
   agreement is corroboration, not redundancy to trim.
5. **Confirm scope.** Does the PR description's stated scope match what the diff actually contains?
   Flag scope creep (unrelated files, "while I was here" changes) even if every individual agent
   passed — none of them are scoped to check this across the whole PR.
6. **Synthesize one Verdict**, not seven. A single Critical finding from any attached report makes
   the aggregate BLOCKED, regardless of how clean the others are.

## Must not

- Duplicate every individual agent's full findings verbatim. Summarize; link back to the source
  report for detail.
- Downgrade a Critical finding from a specialist report because the rest of the PR looks good.
- Treat a clean aggregate as approval to merge. State plainly, every time: human review is still
  required (see [authority model](../README.md#authority-model)).
- Invent a specialist finding this agent didn't actually see reported. If a needed report is
  missing, say so as a finding ("Dependency Review required, not run") — do not guess what it would
  have said.

## Output

Use the [standard output format](../README.md#output-format), with these additions:

- **Attached reports** — list which specialist agents' reports this assessment is based on, and
  which (if any) were skipped and why.
- **Conflicts** — any disagreement between attached reports, and this agent's recommendation for
  resolving it.
- The **Final Recommendation** must additionally state, verbatim: "Human review is still required
  regardless of this verdict."
