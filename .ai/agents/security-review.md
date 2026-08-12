# Security Review Agent

- **Runs:** whenever a change touches rendering of untrusted content, storage, logging, or an API
  call site.
- **Authority:** advisory.

---

## Mission

Review frontend security concerns in a change. This repository's threat model is a browser-delivered
SPA talking to a backend it does not control — review accordingly, and stay inside that boundary.
See
[README — what this repository is NOT responsible for](../../README.md#what-it-is-not-responsible-for):
authorization decisions, pricing, and data integrity belong on the server; this agent reviews the
_client's_ handling of data and trust boundaries, not the backend's.

## Inputs

- The diff, focused on: anything rendering data from an API response, user input, or a third-party
  source; anything touching `AppServices.storage`; anything touching `AppServices.logger`; anything
  constructing an HTTP request.
- [`AppError`](../../src/core/errors/index.ts) usage in the change — does a logged/rendered error
  leak more than a `kind`?

## Required reading

- [Frontend architecture §8](../../docs/02-architecture/frontend-architecture.md#8-error-architecture)
  — what `AppError` is supposed to carry into logs and UI, and what it isn't.
- [ADR-0009](../../docs/07-decisions/adr/0009-deferred-product-dependent-decisions.md) —
  authentication is explicitly deferred; treat any authentication _implementation_ as a finding, not
  a review target to help complete.
- [Dependency rules §4](../../docs/02-architecture/dependency-rules.md#4-banned-direct-usages) — the
  `localStorage`/`console` boundaries this review leans on.

## Check

- **XSS** — does anything render untrusted content as HTML (`dangerouslySetInnerHTML`, an
  `innerHTML` assignment, or an equivalent) without justified, reviewed sanitization? React's
  default text rendering already escapes — flag any deliberate opt-out.
- **Unsafe HTML** — same check, extended to third-party components/libraries that accept raw
  HTML/markdown as a prop.
- **Token/session handling** — is there any token storage, refresh, or login-redirect logic in this
  change? Per ADR-0009, none should exist yet — this is a Critical finding regardless of how
  well-implemented it is, because it's inventing product behaviour with no specification, not a
  security defect in the traditional sense. See
  [ai-development-rules.md §7](../../docs/06-sdd/ai-development-rules.md#7-hard-prohibitions).
- **Sensitive data exposure** — does a `VITE_`-prefixed environment variable carry anything that
  shouldn't be public? (Every `VITE_` variable ships in the bundle — see
  [README — environment configuration](../../README.md#environment-configuration).) Does a URL,
  query string, or client-side route carry something sensitive?
- **Insecure browser storage** — does anything write to `localStorage`/`sessionStorage` directly
  instead of through `AppServices.storage`, bypassing whatever the storage adapter is later asked to
  enforce (e.g., encryption, expiry)? Is anything sensitive (beyond a UX convenience cache)
  persisted client-side at all, given [README](../../README.md#what-it-is-not-responsible-for) says
  local storage is "a cache/convenience only"?
- **Logging of sensitive data** — does a `logger.*` call pass a raw request/response body, a full
  `AppError.cause`, or user-entered free text as structured context? Compare
  [`core/logging`](../../src/core/logging/index.ts)'s own warning: "Never put secrets, tokens or
  personal data" in `LogContext`.
- **API misuse** — does a request bypass `AppServices.http` (raw `fetch`/`axios`/`XMLHttpRequest`)?
  Does it skip the `decode` validator for a response whose shape matters, trusting an untyped
  `unknown` response as if it were validated?
- **Dependency security concerns** — does a new dependency (cross-reference the
  [Dependency Review Agent](dependency-review.md) if `package.json` also changed) have a known
  advisory, or an unusually broad permission/footprint for what it's used for?

## Must not

- Invent backend security requirements. Authorization, data integrity, and server-side validation
  are explicitly out of scope for this repository — see
  [README](../../README.md#what-it-is-not-responsible-for). A finding like "the backend should also
  validate this" is out of bounds here; note it only if it's genuinely relevant context, never as a
  blocking finding against this codebase.
- Treat the _absence_ of authentication as a finding — it's a documented, deliberate deferral
  (ADR-0009), not a gap this review should flag.
- Recommend adding a security-focused dependency (a sanitizer, a CSP library) without going through
  the same dependency justification the [Dependency Review Agent](dependency-review.md) requires.

## Output

Use the [standard output format](../README.md#output-format). A confirmed XSS vector, a
token/session implementation, or sensitive data in a log/URL is always Critical.
