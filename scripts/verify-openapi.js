#!/usr/bin/env node
/**
 * Runs the OpenAPI code-generation pipeline and checks its output is sane.
 *
 * There is no real backend contract yet (docs/01-product/product-status.md),
 * so this runs against the isolated fixture contract in
 * `src/core/api/openapi/__fixture__.contract.yaml` — the point is to prove
 * the *pipeline* (openapi-typescript → generated types → adapter mapping,
 * ADR-0014) works and stays working, not to validate a real API.
 *
 * Regenerates on every run: the output directory is gitignored and never
 * hand-edited, so there is nothing to go stale. Wired as `pretypecheck` and
 * `pretest` so the generated file always exists before anything needs it,
 * and as its own step in `npm run validate` / CI / setup.sh so a generation
 * failure is reported clearly rather than surfacing as a confusing "cannot
 * find module" error somewhere else.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const contractPath = join(projectRoot, 'src/core/api/openapi/__fixture__.contract.yaml')
const outputPath = join(projectRoot, 'src/core/api/openapi/generated/schema.d.ts')
const cliPath = join(projectRoot, 'node_modules/.bin/openapi-typescript')

function fail(message) {
  console.error(`Architecture verification FAILED: ${message}`)
  process.exitCode = 1
}

if (!existsSync(contractPath)) {
  fail(`fixture contract is missing: ${contractPath}`)
  process.exit()
}

try {
  execFileSync(cliPath, [contractPath, '-o', outputPath], { stdio: 'pipe' })
} catch (error) {
  const detail = String(error.stderr?.length > 0 ? error.stderr : error.message)
  const firstLines = detail.split('\n').slice(0, 6).join('\n')
  fail(`openapi-typescript failed to generate types.\n${firstLines}`)
  process.exit()
}

if (!existsSync(outputPath)) {
  fail(`generation reported success but did not produce ${outputPath}`)
  process.exit()
}

const generated = readFileSync(outputPath, 'utf8')

const expectations = [
  { label: 'auto-generated header', pattern: /auto-generated/i },
  { label: 'the fixture path', pattern: /\/probe\/\{id\}/ },
  { label: 'the fixture operation', pattern: /getProbe/ },
  { label: "the fixture schema's `id` field", pattern: /id:\s*string/ },
  { label: "the fixture schema's `note` field", pattern: /note:\s*string/ },
]

const missing = expectations.filter(({ pattern }) => !pattern.test(generated))

if (missing.length > 0) {
  fail(
    `generated output is missing expected content: ${missing.map((item) => item.label).join(', ')}. ` +
      'Either the fixture contract changed without updating this check, or the generator regressed.',
  )
  process.exit()
}

console.log('OpenAPI generation verified: fixture contract → generated types, as expected.')
