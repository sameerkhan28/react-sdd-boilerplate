# ADR-0001: Build tooling and framework baseline

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

An empty repository, no product requirements, and a Python backend in a separate repository. The
frontend must be a browser-delivered SPA that will grow substantially and be maintained for years.
The local toolchain is Node 20.19.4 / npm 10.8.2.

The selection criterion is **not** "the most popular React stack". It is: which choices give a
stable, replaceable, maintainable foundation, and which of them are cheap to reverse?

## Decision

| Concern          | Choice                                                                         | Reversibility                                                   |
| ---------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| UI runtime       | **React 19.2**                                                                 | Low — this is the framework decision; reversing it is a rewrite |
| Build/dev server | **Vite 8.2**                                                                   | High — build tooling touches no application code                |
| Language         | **TypeScript** (see [ADR-0002](./0002-pin-typescript-6-defer-typescript-7.md)) | Low                                                             |
| Package manager  | **npm 10**                                                                     | High                                                            |
| Module format    | ESM (`"type": "module"`)                                                       | High                                                            |

Rejected at this stage: a meta-framework (Next.js, Remix/React Router framework mode), because this
repository is explicitly a **client application against an existing Python backend**. A
meta-framework's principal value is its server layer — routing conventions, server rendering, server
actions, its own data layer. Adopting it here would introduce a second backend into a system that
already has one, couple our routing and data access to that framework's conventions, and add
deployment requirements (a Node server) that nothing has asked for.

npm over pnpm/yarn: npm ships with Node, so `setup.sh` needs no bootstrapping step and CI needs no
extra install. pnpm's disk/speed advantages are real but do not outweigh a zero-prerequisite setup
for a single-package repository. Revisit if this becomes a monorepo.

## Alternatives considered

| Option                          | Why rejected                                                                                                                                                                      |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js                         | Adds a Node server and framework-owned data/routing conventions to a project that already has a Python backend. Couples product code to framework idioms that are hard to unwind. |
| React Router framework mode     | Same objection, smaller scale: it pulls routing into build/server concerns rather than leaving it a client detail.                                                                |
| Create React App                | Unmaintained.                                                                                                                                                                     |
| Rspack / Webpack                | Slower dev loop, heavier configuration, no compensating benefit here.                                                                                                             |
| Vanilla JS / other UI framework | React is the team's baseline and the ecosystem constraint; nothing in the brief challenges it.                                                                                    |
| pnpm / yarn                     | Extra prerequisite for every developer and CI job; no material benefit for a single package.                                                                                      |

## Consequences

**Positive**

- Fast dev loop; standard, well-understood build output.
- No server runtime to operate — the app deploys as static assets.
- Build tooling is isolated from application code: no application module imports Vite.

**Negative / accepted costs**

- No SSR/SSG. If SEO or first-paint-on-slow-networks later becomes a requirement, this must be
  revisited — that would be a significant change.
- React 19 is a fast-moving baseline; we accept periodic upgrade work.
- Vite 8 requires Node `^20.19 || >=22.12`, which sets our floor.

## Replacement cost

Replacing Vite: configuration files and `index.html` only — no application code imports the bundler.
Replacing React: a rewrite of the presentation layer, but domain and application layers are
framework-free by construction and would survive.

## Revisit when

- SSR, SEO, or streaming becomes a stated requirement.
- The repository becomes a monorepo (revisit the package manager).
- Node 20 reaches end of life (revisit the engine floor).
