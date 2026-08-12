# Testing Strategy

- **Status:** Authoritative.
- **Last reviewed:** 2026-08-11
- **Tools:** Vitest (runner), Testing Library (component), Playwright (E2E).

---

## 1. Principle

> Test **behaviour and contracts**, not implementation.

A test that breaks when you rename a private function, reorder a hook, or change a CSS class is a
liability. A test that breaks when the observable behaviour changes is an asset.

The architecture is designed to make the valuable tests cheap: because domain and application code
is framework-free and receives its dependencies as parameters, most logic is testable as plain
functions — no DOM, no mock frameworks, no module mocking.

## 2. Layers

| Layer           | What it covers                                                                       | Environment | Speed      | Where                  |
| --------------- | ------------------------------------------------------------------------------------ | ----------- | ---------- | ---------------------- |
| **Unit**        | Domain rules, application use cases, `core/*` contracts and adapters, pure utilities | Node        | ms         | Colocated `*.test.ts`  |
| **Component**   | A component's rendered behaviour from the user's perspective                         | jsdom       | tens of ms | Colocated `*.test.tsx` |
| **Integration** | A feature slice end-to-end _inside_ the app: presentation → application → fake port  | jsdom       | ~100ms     | Colocated `*.test.tsx` |
| **E2E**         | Critical user paths through the real built app                                       | Chromium    | seconds    | `e2e/*.spec.ts`        |

### Distribution

Most tests are unit tests, because most logic should be in framework-free layers. E2E is reserved
for a small number of high-value paths — it is the slowest and most brittle layer, and it is not
where you get coverage.

There is **no coverage percentage target**. A number invites tests written to move the number. What
is required: every behaviour change ships with a test that would fail without the change. Coverage
is reported (`npm run test:coverage`) to find _untested areas_, not to gate on a ratio.

## 3. Unit tests

Scope: one module. Real collaborators where they are pure; **fake ports** where they do IO.

```ts
// A use case is tested by handing it fakes — no mocking library needed.
const logger = createNoopLogger()
const http: HttpClient = { request: async () => ({ status: 200, headers: {}, data: fixture }) }
```

Rules:

- **Prefer hand-written fakes over mocks.** A fake implements the port; it stays honest because
  TypeScript checks it against the contract. `vi.mock` of a module path couples the test to the
  module graph and is a last resort.
- **No mocking of internal modules.** If a test needs to mock something internal, the dependency
  should have been a parameter.
- **Test the contract, both ways.** For each `core/*` port, test the adapter against the same
  expectations any future adapter must satisfy — those tests become the acceptance suite for a
  replacement.
- **Test error paths.** Every adapter must be tested for how it maps failures into `AppError`.
- **Prefer a library's own testing hook over a mocking package.** The Axios adapter's tests use
  Axios's own `adapter` config option (a first-class, documented API) to fake responses — no
  `axios-mock-adapter` or similar package was added. Reach for a dedicated mocking library only once
  a real backend contract exists and the traffic is genuinely too complex for this.
- **Test real transport behaviour against a real transport, not a fake of it.** Timeout and
  cancellation live inside Axios's actual Node `http` adapter, not in code a custom `adapter`
  function could faithfully stand in for — those tests spin up a throwaway local `http` server
  (Node's built-in module) instead. If you are tempted to fake a library's _internal_ timing
  behaviour, that is usually the sign to test against the real thing instead.
- **Framework-free layers are still testable.** `domain/`, `application/` and `infrastructure/`
  production code may not import third-party packages, but their colocated test files may import the
  test framework and `@/test/**` fixtures. Production code may never import a test file. Both halves
  of that rule are pinned by fixtures in `npm run verify:boundaries`.

## 4. Component tests

Use Testing Library. Query the way a user perceives the UI.

```text
Preferred:  getByRole, getByLabelText, getByText
Acceptable: getByTestId  — only for things with no accessible identity
Banned:     querying by CSS class, tag structure, or component internals
```

Rules:

- **Interact via `userEvent`**, not by calling handlers directly.
- **Assert what the user observes** — text, roles, state of controls — not props or state.
- **Render with the real providers** via the shared test render helper, so the tested component gets
  a real `AppServices` container populated with fakes.
- **No snapshot tests of markup.** They assert nothing and are approved blindly. Narrow snapshots of
  serialisable _data_ are acceptable.
- **Accessibility is behaviour.** If a control has no accessible name, the test should be hard to
  write — fix the component, not the query.

## 5. Integration tests

The seam is the **port**, not the network. A feature's presentation and application layers run for
real; the infrastructure adapter is replaced with a fake implementing the same port.

When real backend contracts exist, HTTP-level mocking (MSW) will be introduced for adapter contract
tests — see [ADR-0009](../07-decisions/adr/0009-deferred-product-dependent-decisions.md). It is
deliberately not installed yet: there is no API contract to mock.

## 6. E2E tests

Playwright against the production build (`vite preview`), Chromium by default. Additional browsers
are a product decision — the support matrix is [TBD](../01-product/product-status.md).

Rules:

- **Critical paths only.** Every E2E test must justify its runtime.
- **No test depends on another test.** Each sets up and tears down its own state.
- **No arbitrary waits.** Use Playwright's auto-waiting assertions; `waitForTimeout` is banned.
- **Select by role or `data-testid`**, never by CSS structure.
- **The smoke test is a permanent fixture:** the app boots, renders, and logs no console errors. It
  is the canary for provider/config/build regressions.

Current E2E coverage is a single smoke test. Product journeys are TBD.

## 7. What not to test

- Third-party library internals (React Router routes, Zod's own parsing).
- Type-level guarantees the compiler already enforces.
- Trivial pass-through code with no logic.
- Exact log strings, or that a logger was called — unless the log _is_ the contract.

## 8. Test quality rules

- **A test must be able to fail.** Before trusting a new test, verify it fails against the unfixed
  code.
- **No conditional logic in tests.** Branches in a test mean it is testing two things.
- **Deterministic.** No real timers, no real network, no real clock. Inject time; use
  `vi.useFakeTimers()` when timing is the subject.
- **Named for behaviour:** `'maps a 401 response to an unauthorized AppError'`, not
  `'test request'`.
- **Colocated** with the code they test, so deleting a module deletes its tests.

## 9. Commands

```bash
npm test                    # unit + component, single run
npm run test:watch          # watch mode
npm run test:coverage       # coverage report
npm run test:e2e            # E2E (requires: npm run test:e2e:install once)
npm run verify:boundaries   # asserts the architecture rules actually fire
```

`verify:boundaries` is a test of the _tooling_, not of the application: it writes temporary fixture
features, asserts that each documented boundary violation is reported and that well-formed code is
not, then deletes them. Without it, a boundary rule that stopped matching would look identical to a
codebase with no violations.

CI runs unit, component, and E2E on every push and pull request — see
[development workflow](./development-workflow.md).
