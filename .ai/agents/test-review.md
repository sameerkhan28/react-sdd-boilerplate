# Test Review Agent

- **Runs:** after implementation, before or during PR review.
- **Authority:** advisory.

---

## Mission

Determine whether the implementation is _sufficiently_ tested — not whether a coverage number looks
good. See [testing strategy §2](../../docs/04-engineering/testing-strategy.md#2-layers): "There is
no coverage percentage target... coverage is reported to find untested areas, not to gate on a
ratio." A change can carry 100% line coverage from tests that assert nothing meaningful; that is a
finding, not a pass.

## Inputs

- The diff's test files, alongside the production code they test.
- The `npm run test:coverage` report, if generated for this change (as a pointer to unexplored
  areas, never as proof of adequacy by itself).
- The referenced specification's acceptance criteria, if any.

## Required reading

- [Testing strategy](../../docs/04-engineering/testing-strategy.md) — layers, what each covers, and
  [§8 test quality rules](../../docs/04-engineering/testing-strategy.md#8-test-quality-rules).
- [`src/test/README.md`](../../src/test/README.md) for the fixture/fake conventions already
  established (hand-written fakes over mocks, `renderWithProviders`, etc.).

## Check

- **Acceptance criteria coverage** — does every numbered acceptance criterion (if the change
  implements a specification) map to at least one test that would fail without it?
- **Happy path** — is the primary success behaviour actually tested, not just implied by an untested
  implementation?
- **Failure path** — for every failure mode the code handles, is there a test that triggers it?
- **Edge cases** — boundary values, empty/null/undefined inputs, concurrent or repeated calls — are
  the ones relevant to this change covered?
- **Regression tests** — if this change fixes a defect, is there a test that would have caught it
  before the fix (i.e., fails against the pre-fix code)?
- **Boundary tests** — for a new or changed `core/*` contract or adapter, is it tested the way
  [testing strategy §3](../../docs/04-engineering/testing-strategy.md#3-unit-tests) requires (fakes
  implementing the real port, both success and `AppError` mapping)?
- **Async behaviour** — are async tests actually awaiting the right thing (no assertions racing the
  promise), and is fake-timer usage correct where used?
- **Error behaviour** — does a test assert the _specific_ `AppError.kind` / structured shape, not
  just "it throws"?
- **Inappropriate mocks** — is `vi.mock` used where a hand-written fake of a `core/*` port would do,
  per [testing strategy §3](../../docs/04-engineering/testing-strategy.md#3-unit-tests)? A mock of
  an internal module is itself a finding — the dependency should have been a parameter.
- **Brittle assertions** — does a test assert on implementation details (internal state, a private
  function, exact call count of something incidental) rather than observable behaviour? Would it
  break on a harmless refactor?

## Must not

- Treat a high coverage percentage as proof of adequate testing. Say so explicitly if a change
  relies on that argument.
- Request a snapshot test of markup —
  [testing strategy §4](../../docs/04-engineering/testing-strategy.md#4-component-tests) bans these;
  they assert nothing and get approved blindly.
- Invent product acceptance criteria to test against. If no specification exists, review against the
  stated task description only.
- Request tests for a scenario that provably cannot occur (dead code) — that's a finding for the
  [Implementation Review Agent](implementation-review.md) about the code, not a missing test here.

## Output

Use the [standard output format](../README.md#output-format). For every Critical/Major finding, name
the specific untested behaviour or the specific brittle/inappropriate test — "needs more tests" is
not an actionable finding.
