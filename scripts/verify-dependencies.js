#!/usr/bin/env node
/**
 * Fails if a direct dependency competes with an already-decided approved
 * technology (CLAUDE.md § Approved Technology Policy; ADRs 0005–0017).
 *
 * This exists because `eslint-plugin-boundaries` (`verify:boundaries`)
 * operates on *imports in source files* — it cannot see a package that is
 * installed but never imported, or one an AI agent added "just in case."
 * Reading `package.json` directly closes that gap. The two checks are
 * complementary, not overlapping: one watches what the code imports, this
 * one watches what the manifest declares.
 *
 * Deliberately reads only `package.json`'s own `dependencies` and
 * `devDependencies` — never `package-lock.json` or `node_modules` — so a
 * prohibited package pulled in transitively by an approved one is never
 * flagged. The rule is about what *this project* chose to depend on, not
 * about what ends up on disk.
 *
 * Run via `npm run verify:dependencies`; part of `npm run verify:architecture`,
 * `npm run validate`, and CI.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Each entry names the concern an approved technology already owns, the
 * approved technology itself, and the packages prohibited as competitors.
 * `*` matches a scope prefix (e.g. `@reduxjs/*`) — nothing more exotic than
 * that is needed here.
 */
const POLICY = [
  {
    concern: 'Server state',
    approved: 'TanStack Query (@tanstack/react-query)',
    prohibited: ['swr'],
  },
  {
    concern: 'Client/application state',
    approved: 'Zustand',
    prohibited: [
      'redux',
      '@reduxjs/*',
      'react-redux',
      'mobx',
      'mobx-react',
      'mobx-react-lite',
      'jotai',
      'recoil',
    ],
  },
  {
    concern: 'Forms',
    approved: 'React Hook Form',
    prohibited: ['formik', 'final-form', 'react-final-form'],
  },
  {
    concern: 'Validation',
    approved: 'Zod',
    prohibited: ['yup', 'joi', 'valibot'],
  },
  {
    concern: 'HTTP transport',
    approved: 'Axios',
    prohibited: [
      'ky',
      'superagent',
      'node-fetch',
      'cross-fetch',
      'isomorphic-fetch',
      'whatwg-fetch',
    ],
  },
  {
    concern: 'Internationalization',
    approved: 'i18next + react-i18next',
    prohibited: ['react-intl', '@lingui/*', 'lingui'],
  },
  {
    concern: 'Routing',
    approved: 'React Router',
    prohibited: ['@tanstack/react-router', 'wouter'],
  },
  {
    concern: 'E2E testing',
    approved: 'Playwright',
    prohibited: ['cypress'],
  },
  {
    concern: 'Unit/component testing',
    approved: 'Vitest + Testing Library',
    prohibited: ['jest', 'enzyme'],
  },
]

function matches(packageName, pattern) {
  if (pattern.endsWith('/*')) {
    return packageName.startsWith(pattern.slice(0, -1))
  }
  return packageName === pattern
}

function readDirectDependencyNames() {
  const raw = readFileSync(join(projectRoot, 'package.json'), 'utf8')
  const manifest = JSON.parse(raw)
  return new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.devDependencies ?? {}),
  ])
}

function main() {
  const declared = readDirectDependencyNames()
  const violations = []

  for (const rule of POLICY) {
    for (const pattern of rule.prohibited) {
      for (const packageName of declared) {
        if (matches(packageName, pattern)) {
          violations.push({ packageName, rule })
        }
      }
    }
  }

  if (violations.length > 0) {
    console.error('Dependency policy verification FAILED:\n')
    for (const { packageName, rule } of violations) {
      console.error(
        `  ✗ "${packageName}" is a direct dependency, but ${rule.concern} is already decided: ` +
          `use ${rule.approved} instead.`,
      )
    }
    console.error(
      '\nIf this is a deliberate, approved change to the technology policy, update CLAUDE.md,\n' +
        'the dependency-rules.md table, and scripts/verify-dependencies.js together, with an ADR\n' +
        'explaining the change. Do not remove a package from this list to make a build pass.\n',
    )
    process.exitCode = 1
    return
  }

  console.log(
    `Dependency policy verified: ${String(declared.size)} direct dependencies, none prohibited.`,
  )
}

main()
