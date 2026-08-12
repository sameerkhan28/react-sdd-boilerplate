#!/usr/bin/env node
/**
 * Verifies that the architectural boundary rules actually fire.
 *
 * Why this exists: the enforcement configuration in eslint.config.js is
 * intricate (path patterns, captured values, template substitution, per-scope
 * rule overrides). Its worst failure mode is silent — a pattern stops matching,
 * every lint run stays green, and the architecture erodes with nothing to show
 * for it. A config that enforces nothing looks exactly like a codebase with no
 * violations.
 *
 * So we check both directions against temporary fixtures:
 *   1. legitimate code produces NO errors (no false positives), and
 *   2. every documented rule produces an error (the rules have teeth).
 *
 * Every rule in docs/02-architecture/dependency-rules.md §3 and §4 should have
 * an entry below. Adding or changing a rule means adding a fixture here.
 *
 * Run via `npm run verify:boundaries`; part of `npm run validate` and CI.
 * See docs/07-decisions/adr/0004-enforce-dependency-boundaries-with-eslint.md
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { ESLint } from 'eslint'

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURE_PREFIX = '__boundary_check_'
// Fixtures must sit where the element patterns expect them: a feature segment is
// `src/features/<feature>/<segment>`, so an extra nesting level would classify
// every fixture as the wrong element and make this whole script lie.
const FIXTURE_ROOTS = ['src/features', 'src/core', 'src/shared']

const F = (suffix) => `${FIXTURE_PREFIX}${suffix}`

// ---------------------------------------------------------------------------
// Legitimate code. Every one of these must lint clean.
// ---------------------------------------------------------------------------

const positiveFixtures = {
  // --- a well-formed feature, all four segments ---
  [`src/features/${F('valid')}/domain/types.ts`]: `export interface Thing {
  readonly id: string
}
`,
  [`src/features/${F('valid')}/domain/rules.ts`]: `import type { Thing } from './types'

export function isValid(thing: Thing): boolean {
  return thing.id.length > 0
}
`,
  [`src/features/${F('valid')}/application/port.ts`]: `import type { HttpClient } from '@/core/api'
import { toAppError } from '@/core/errors'
import { publicValue } from '@/features/${F('other')}'

import { isValid } from '../domain/rules'
import type { Thing } from '../domain/types'

export interface ThingRepository {
  load(id: string): Promise<Thing>
}

export async function loadThing(
  repository: ThingRepository,
  http: HttpClient,
  id: string,
): Promise<Thing | null> {
  void http
  void publicValue
  try {
    const thing = await repository.load(id)
    return isValid(thing) ? thing : null
  } catch (error) {
    throw toAppError(error)
  }
}
`,
  [`src/features/${F('valid')}/infrastructure/repository.ts`]: `import type { HttpClient } from '@/core/api'

import type { ThingRepository } from '../application/port'
import type { Thing } from '../domain/types'

export function createThingRepository(http: HttpClient): ThingRepository {
  return {
    load: async (id) => {
      const response = await http.request<Thing>({ method: 'GET', path: \`/things/\${id}\` })
      return response.data
    },
  }
}
`,
  [`src/features/${F('valid')}/presentation/ThingView.tsx`]: `import { useState } from 'react'

import { useServices } from '@/shared/services'

import { isValid } from '../domain/rules'
import type { Thing } from '../domain/types'

export function ThingView({ thing }: { thing: Thing }) {
  const { logger } = useServices()
  const [count] = useState(0)
  logger.debug('render', { count })
  return <p>{isValid(thing) ? thing.id : 'invalid'}</p>
}
`,
  [`src/features/${F('valid')}/index.ts`]: `export { ThingView } from './presentation/ThingView'
export { loadThing } from './application/port'
export type { ThingRepository } from './application/port'
export type { Thing } from './domain/types'
`,

  // --- a second feature, to exercise public-API-only cross-feature access ---
  [`src/features/${F('other')}/index.ts`]: `export const publicValue = 'public'
`,
  [`src/features/${F('other')}/domain/internal.ts`]: `export const internalValue = 'private'
`,

  // --- unit tests in the framework-free layers (review finding F1) ---
  // These are why the `test` file category may import externals: without that
  // exception, domain/application/infrastructure could not be tested at all,
  // which would defeat the point of keeping them framework-free.
  [`src/features/${F('valid')}/domain/rules.test.ts`]: `import { describe, expect, it } from 'vitest'

import { isValid } from './rules'

describe('isValid', () => {
  it('rejects an empty id', () => {
    expect(isValid({ id: '' })).toBe(false)
  })
})
`,
  [`src/features/${F('valid')}/application/port.test.ts`]: `import { describe, expect, it } from 'vitest'

import { createTestServices } from '@/test/services'

import { loadThing } from './port'

describe('loadThing', () => {
  it('returns null when the loaded thing is invalid', async () => {
    const { http } = createTestServices()
    const repository = { load: () => Promise.resolve({ id: '' }) }

    await expect(loadThing(repository, http, 'x')).resolves.toBeNull()
  })
})
`,
  [`src/features/${F('valid')}/infrastructure/repository.test.ts`]: `import { describe, expect, it } from 'vitest'

import { createAxiosHttpClient } from '@/core/api/adapters'
import { createNoopLogger } from '@/core/logging/adapters'

import { createThingRepository } from './repository'

describe('createThingRepository', () => {
  it('is built over the HttpClient contract', () => {
    const http = createAxiosHttpClient({
      baseUrl: 'https://api.test',
      defaultTimeoutMs: 1000,
      logger: createNoopLogger(),
    })

    expect(typeof createThingRepository(http).load).toBe('function')
  })
})
`,
  [`src/features/${F('valid')}/presentation/ThingView.test.tsx`]: `import { describe, expect, it } from 'vitest'

import { renderWithProviders } from '@/test/render'

import { ThingView } from './ThingView'

describe('ThingView', () => {
  it('renders the id', () => {
    const { getByText } = renderWithProviders(<ThingView thing={{ id: 'abc' }} />)

    expect(getByText('abc')).toBeTruthy()
  })
})
`,

  // --- legitimate core code: contracts composing other contracts ---
  [`src/core/${F('valid')}/index.ts`]: `import type { AppErrorKind } from '@/core/errors'
import type { ValidationIssue } from '@/core/validation'

export interface ProbeReport {
  readonly kind: AppErrorKind
  readonly issues: readonly ValidationIssue[]
}
`,
  [`src/core/${F('valid')}/probe.test.ts`]: `import { describe, expect, it } from 'vitest'

import type { ProbeReport } from './index'

describe('ProbeReport', () => {
  it('is a plain contract', () => {
    const report: ProbeReport = { kind: 'unknown', issues: [] }

    expect(report.kind).toBe('unknown')
  })
})
`,

  // --- legitimate shared code: may use core contracts ---
  [`src/shared/${F('valid')}/index.ts`]: `import { isAppError } from '@/core/errors'

export function describeFailure(error: unknown): string {
  return isAppError(error) ? error.kind : 'unknown'
}
`,

  // --- legitimate core-adapters code: the one place Axios is allowed ---
  // A loose file alongside the real adapters, not a nested
  // `__boundary_check_*` directory: the axios exception (unlike the
  // `core-adapters` *element* type) is deliberately scoped to the literal
  // path `src/core/api/adapters`, not the wildcard `src/core/*/adapters`
  // (nothing else under core needs Axios) — so this fixture has to live at
  // that literal path to test it. `removeFixtures()` cleans up this loose
  // file specifically; see the comment there.
  //
  // This is a positive fixture on purpose: a real regression here (the
  // `core/api/adapters` override losing to the broader `core/**` block
  // because flat config applies later blocks last) shipped during
  // development and was caught only by manual probing, not by this script —
  // this fixture exists specifically so that class of bug fails automatically
  // next time.
  [`src/core/api/adapters/${FIXTURE_PREFIX}valid.ts`]: `import axios from 'axios'

export function createProbeHttpClient() {
  return axios.create()
}
`,
}

// ---------------------------------------------------------------------------
// Violations. Each must be reported by the named rule(s).
// ---------------------------------------------------------------------------

const violations = [
  // --- dependency direction (dependency-rules.md §3) ---
  {
    label: 'domain must not import React',
    path: `src/features/${F('bad_domain_react')}/domain/rules.ts`,
    source: `import { useState } from 'react'\nexport const value = useState\n`,
    expect: ['boundaries/dependencies'],
  },
  {
    label: 'domain must not import core contracts',
    path: `src/features/${F('bad_domain_core')}/domain/rules.ts`,
    source: `import { AppError } from '@/core/errors'\nexport const value = AppError\n`,
    expect: ['boundaries/dependencies'],
  },
  {
    label: 'domain must not import shared code',
    path: `src/features/${F('bad_domain_shared')}/domain/rules.ts`,
    source: `import { useServices } from '@/shared/services'\nexport const value = useServices\n`,
    expect: ['boundaries/dependencies'],
  },
  {
    label: 'application must not construct concrete adapters',
    path: `src/features/${F('bad_adapters')}/application/use-case.ts`,
    source: `import { createAxiosHttpClient } from '@/core/api/adapters'\nexport const value = createAxiosHttpClient\n`,
    expect: ['boundaries/dependencies'],
  },
  {
    label: "application must not reach into another feature's internals",
    path: `src/features/${F('bad_cross_feature')}/application/use-case.ts`,
    source: `import { internalValue } from '@/features/${F('other')}/domain/internal'\nexport const value = internalValue\n`,
    expect: ['boundaries/dependencies'],
  },
  {
    label: 'presentation must not import infrastructure',
    path: `src/features/${F('bad_presentation')}/presentation/View.tsx`,
    source: `import { repository } from '../infrastructure/repository'\nexport function View() { return <p>{String(repository)}</p> }\n`,
    extraFiles: {
      [`src/features/${F('bad_presentation')}/infrastructure/repository.ts`]: `export const repository = 'x'\n`,
    },
    expect: ['boundaries/dependencies'],
  },
  {
    label: 'infrastructure must not import presentation',
    path: `src/features/${F('bad_infrastructure')}/infrastructure/repository.ts`,
    source: `import { View } from '../presentation/View'\nexport const repository = View\n`,
    extraFiles: {
      [`src/features/${F('bad_infrastructure')}/presentation/View.tsx`]: `export function View() { return <p>x</p> }\n`,
    },
    expect: ['boundaries/dependencies'],
  },
  {
    label: 'core must not depend on a product feature',
    path: `src/core/${F('bad_core_feature')}/index.ts`,
    source: `import { publicValue } from '@/features/${F('other')}'\nexport const value = publicValue\n`,
    expect: ['boundaries/dependencies'],
  },
  {
    label: 'shared must not depend on a product feature',
    path: `src/shared/${F('bad_shared_feature')}/index.ts`,
    source: `import { publicValue } from '@/features/${F('other')}'\nexport const value = publicValue\n`,
    expect: ['boundaries/dependencies'],
  },
  {
    label: 'production code must not import test fixtures',
    path: `src/features/${F('bad_test_helper')}/presentation/View.tsx`,
    source: `import { createTestServices } from '@/test/services'\nexport function View() { return <p>{String(createTestServices)}</p> }\n`,
    expect: ['boundaries/dependencies'],
  },

  // --- public-API-only access ---
  {
    label: 'a module may only be imported through its public entry point',
    path: `src/features/${F('bad_deep_shared')}/application/use-case.ts`,
    source: `import { useServices } from '@/shared/services/use-services'\nexport const value = useServices\n`,
    expect: ['boundaries/dependencies'],
  },

  // --- import mechanisms that must not bypass the rules ---
  {
    label: 'a barrel re-export must not smuggle a forbidden dependency',
    path: `src/features/${F('bad_reexport')}/index.ts`,
    source: `export { createAxiosHttpClient } from '@/core/api/adapters'\n`,
    expect: ['boundaries/dependencies'],
  },
  {
    label: 'a dynamic import must not bypass the rules',
    path: `src/features/${F('bad_dynamic')}/application/use-case.ts`,
    source: `export async function load() {
  const module = await import('@/core/api/adapters')
  return module.createAxiosHttpClient
}
`,
    expect: ['boundaries/dependencies'],
  },
  {
    label: 'a relative path must not escape into another feature',
    path: `src/features/${F('bad_relative')}/application/use-case.ts`,
    source: `import { internalValue } from '../../${F('other')}/domain/internal'\nexport const value = internalValue\n`,
    expect: ['boundaries/dependencies', 'no-restricted-imports'],
  },

  {
    label: 'production code must not import a test file (which would bundle the test framework)',
    path: `src/features/${F('bad_test_import')}/domain/rules.ts`,
    source: `import { helper } from './helper.test'\nexport const value = helper\n`,
    extraFiles: {
      [`src/features/${F('bad_test_import')}/domain/helper.test.ts`]: `import { expect } from 'vitest'\nexport const helper = expect\n`,
    },
    expect: ['no-restricted-imports'],
  },

  // --- banned third-party and global usage (dependency-rules.md §4) ---
  {
    label: 'application must not import a validation library directly',
    path: `src/features/${F('bad_zod')}/application/use-case.ts`,
    source: `import { z } from 'zod'\nexport const value = z.string\n`,
    expect: ['boundaries/dependencies', 'no-restricted-imports'],
  },
  {
    label: 'core must stay framework-free, including in .tsx files',
    path: `src/core/${F('bad_core_tsx')}/Widget.tsx`,
    source: `import { useState } from 'react'\nexport function Widget() { const [n] = useState(0); return <p>{n}</p> }\n`,
    expect: ['no-restricted-imports'],
  },
  {
    label: 'core must not import Zustand — state is a presentation/application concern',
    path: `src/core/${F('bad_core_zustand')}/index.ts`,
    source: `import { create } from 'zustand'\nexport const value = create\n`,
    expect: ['no-restricted-imports'],
  },
  {
    label: 'core must not import React Hook Form',
    path: `src/core/${F('bad_core_rhf')}/index.ts`,
    source: `import { useForm } from 'react-hook-form'\nexport const value = useForm\n`,
    expect: ['no-restricted-imports'],
  },
  {
    label: 'core must not import react-i18next',
    path: `src/core/${F('bad_core_i18next')}/index.ts`,
    source: `import { useTranslation } from 'react-i18next'\nexport const value = useTranslation\n`,
    expect: ['no-restricted-imports'],
  },
  {
    label: 'core must not import TanStack Query',
    path: `src/core/${F('bad_core_query')}/index.ts`,
    source: `import { useQuery } from '@tanstack/react-query'\nexport const value = useQuery\n`,
    expect: ['no-restricted-imports'],
  },
  {
    label: 'application must not import Axios directly — only AppServices.http',
    path: `src/features/${F('bad_axios_application')}/application/use-case.ts`,
    source: `import axios from 'axios'\nexport const client = axios.create()\n`,
    expect: ['no-restricted-imports'],
  },
  {
    label: 'presentation must not import Axios directly — only AppServices.http',
    path: `src/features/${F('bad_axios_presentation')}/presentation/View.tsx`,
    source: `import axios from 'axios'\nexport function View() { void axios.get('/x'); return <p>x</p> }\n`,
    expect: ['no-restricted-imports'],
  },
  {
    label: 'shared must not import Axios directly — only core/api/adapters constructs one',
    path: `src/shared/${F('bad_axios_shared')}/index.ts`,
    source: `import axios from 'axios'\nexport const client = axios.create()\n`,
    expect: ['no-restricted-imports'],
  },
  {
    label: 'nothing may call fetch outside the API adapter',
    path: `src/features/${F('bad_fetch')}/presentation/View.tsx`,
    source: `export function View() { void fetch('/x'); return <p>x</p> }\n`,
    expect: ['no-restricted-globals'],
  },
  {
    label: 'nothing may use XMLHttpRequest outside the API adapter',
    path: `src/features/${F('bad_xhr')}/presentation/View.tsx`,
    source: `export function View() { void new XMLHttpRequest(); return <p>x</p> }\n`,
    expect: ['no-restricted-globals'],
  },
  {
    label: 'nothing may touch localStorage outside the storage adapter',
    path: `src/features/${F('bad_local_storage')}/presentation/View.tsx`,
    source: `export function View() { localStorage.setItem('k', 'v'); return <p>x</p> }\n`,
    expect: ['no-restricted-globals'],
  },
  {
    label: 'nothing may touch sessionStorage outside the storage adapter',
    path: `src/features/${F('bad_session_storage')}/application/use-case.ts`,
    source: `export function run(): void { sessionStorage.setItem('k', 'v') }\n`,
    expect: ['no-restricted-globals'],
  },
  {
    label: 'nothing may use console outside the logging adapter',
    path: `src/features/${F('bad_console')}/presentation/View.tsx`,
    source: `export function View() { console.log('leak'); return <p>x</p> }\n`,
    expect: ['no-console'],
  },
  {
    label: 'nothing may read import.meta.env outside core/configuration',
    path: `src/features/${F('bad_env')}/application/use-case.ts`,
    source: `export const value = import.meta.env.VITE_API_BASE_URL\n`,
    expect: ['no-restricted-syntax'],
  },
  {
    label: 'nothing may read process.env in browser code',
    path: `src/features/${F('bad_process_env')}/application/use-case.ts`,
    source: `export const value = process.env.NODE_ENV\n`,
    expect: ['no-restricted-syntax'],
  },
]

function write(relativePath, contents) {
  const target = join(projectRoot, relativePath)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, contents, 'utf8')
}

function writeFixtures() {
  for (const [path, contents] of Object.entries(positiveFixtures)) {
    write(path, contents)
  }
  for (const violation of violations) {
    write(violation.path, violation.source)
    for (const [path, contents] of Object.entries(violation.extraFiles ?? {})) {
      write(path, contents)
    }
  }
}

// Directories a fixture is written directly into (not one of FIXTURE_ROOTS
// itself): loose `__boundary_check_*` files here, not nested directories,
// because the fixture needs to sit at a literal path a rule is scoped to
// rather than at a synthetic module name. See the axios positive fixture.
const LOOSE_FIXTURE_DIRS = ['src/core/api/adapters']

function removeFixtures() {
  for (const root of FIXTURE_ROOTS) {
    const absoluteRoot = join(projectRoot, root)
    let entries
    try {
      entries = readdirSync(absoluteRoot, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      if (entry.isDirectory() && entry.name.startsWith(FIXTURE_PREFIX)) {
        rmSync(join(absoluteRoot, entry.name), { recursive: true, force: true })
      }
    }
  }

  for (const dir of LOOSE_FIXTURE_DIRS) {
    const absoluteDir = join(projectRoot, dir)
    let entries
    try {
      entries = readdirSync(absoluteDir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      if (entry.isFile() && entry.name.startsWith(FIXTURE_PREFIX)) {
        rmSync(join(absoluteDir, entry.name), { force: true })
      }
    }
  }
}

function errorsFor(results, relativePath) {
  const absolute = join(projectRoot, relativePath)
  const messages = results.find((result) => result.filePath === absolute)?.messages ?? []
  return messages.filter((message) => message.severity === 2)
}

async function main() {
  removeFixtures()
  writeFixtures()

  const failures = []

  try {
    const eslint = new ESLint({ cwd: projectRoot, ignore: false })
    const patterns = [
      ...FIXTURE_ROOTS.map((root) => `${join(projectRoot, root)}/${FIXTURE_PREFIX}*/**/*.{ts,tsx}`),
      ...LOOSE_FIXTURE_DIRS.map((dir) => `${join(projectRoot, dir)}/${FIXTURE_PREFIX}*.{ts,tsx}`),
    ]
    const results = await eslint.lintFiles(patterns)

    // 1. No false positives: legitimate code must lint clean.
    for (const path of Object.keys(positiveFixtures)) {
      const errors = errorsFor(results, path)
      if (errors.length > 0) {
        failures.push(
          `FALSE POSITIVE: ${path} is legitimate but reported ${String(errors.length)} error(s): ` +
            errors.map((message) => `${String(message.ruleId)} — ${message.message}`).join(' | '),
        )
      }
    }

    // 2. No false negatives: every documented rule must actually fire.
    for (const violation of violations) {
      const reported = new Set(errorsFor(results, violation.path).map((message) => message.ruleId))
      for (const expected of violation.expect) {
        if (!reported.has(expected)) {
          failures.push(
            `NOT ENFORCED: ${violation.label} — expected ${expected} on ${violation.path}, ` +
              `got [${[...reported].join(', ') || 'no errors'}]`,
          )
        }
      }
    }
  } finally {
    removeFixtures()
  }

  if (failures.length > 0) {
    console.error('Architecture boundary verification FAILED:\n')
    for (const failure of failures) {
      console.error(`  ✗ ${failure}`)
    }
    console.error('\nThe enforcement configuration in eslint.config.js no longer matches')
    console.error('docs/02-architecture/dependency-rules.md. Fix one or the other.\n')
    process.exitCode = 1
    return
  }

  const positives = Object.keys(positiveFixtures).length
  const negatives = violations.reduce((total, violation) => total + violation.expect.length, 0)
  console.log(
    `Architecture boundaries verified: ${String(positives)} legitimate files lint clean, ` +
      `${String(negatives)} rule assertions enforced.`,
  )
}

await main()
