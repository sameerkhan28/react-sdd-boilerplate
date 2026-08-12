import js from '@eslint/js'
import boundaries from 'eslint-plugin-boundaries'
import prettier from 'eslint-config-prettier'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

/**
 * Architecture enforcement lives here, not only in documentation.
 * Every rule below implements a specific clause of
 * docs/02-architecture/dependency-rules.md. Changing a rule means changing that
 * document in the same pull request.
 */

const DOCS = 'docs/02-architecture/dependency-rules.md'

/**
 * Element classification. `partialMatch: false` means each pattern is matched
 * against the full path from the project root, so descriptor order is the only
 * thing that decides precedence — most specific first.
 *
 * `root` is the deliberate catch-all placed last: it captures `src/main.tsx`
 * and `src/vite-env.d.ts`. Any *new* unclassified folder also lands there, and
 * because `root` may only import `app`, its first real import fails the lint —
 * which is the intended signal to classify it explicitly.
 */
const elements = [
  { type: 'test-support', pattern: 'src/test', partialMatch: false },
  { type: 'app', pattern: 'src/app', partialMatch: false },
  {
    type: 'core-adapters',
    pattern: 'src/core/*/adapters',
    capture: ['module'],
    partialMatch: false,
  },
  { type: 'core', pattern: 'src/core/*', capture: ['module'], partialMatch: false },
  { type: 'shared', pattern: 'src/shared/*', capture: ['module'], partialMatch: false },
  {
    type: 'feature-segment',
    pattern: 'src/features/*/*',
    capture: ['feature', 'segment'],
    partialMatch: false,
  },
  { type: 'feature', pattern: 'src/features/*', capture: ['feature'], partialMatch: false },
  { type: 'root', pattern: 'src', partialMatch: false },
]

const boundaryMessage = `Boundary violation: "{{from.element.type}}" must not import "{{to.element.type}}". See ${DOCS}`

const NETWORK_GLOBALS = [
  {
    name: 'fetch',
    message: `Use AppServices.http. Direct fetch belongs in src/core/api/adapters. See ${DOCS}`,
  },
  { name: 'XMLHttpRequest', message: `Use AppServices.http. See ${DOCS}` },
]

const STORAGE_GLOBALS = [
  { name: 'localStorage', message: `Use AppServices.storage. See ${DOCS}` },
  { name: 'sessionStorage', message: `Use AppServices.storage. See ${DOCS}` },
]

// Every UI-framework-coupled package approved elsewhere in the stack
// (CLAUDE.md § Approved Technology Policy). `core/` owns none of these —
// state, forms, i18n and server-state hooks are presentation/application
// concerns, not infrastructure ones (frontend-architecture.md §10/§11).
const FRAMEWORK_PACKAGES = [
  'react',
  'react-dom',
  'react-dom/*',
  'react-router',
  'react-router/*',
  'zustand',
  'zustand/*',
  'react-hook-form',
  '@hookform/resolvers',
  '@hookform/resolvers/*',
  'i18next',
  'react-i18next',
  '@tanstack/react-query',
]

/** Builds the restricted-import options for a scope. See the note above the rules. */
function restrictedImports({ zod, react, axios }) {
  return {
    paths: [
      ...(zod
        ? [
            {
              name: 'zod',
              message: `Use the Validator contract from @/core/validation. Zod lives behind an adapter. See ${DOCS}`,
            },
          ]
        : []),
      ...(axios
        ? [
            {
              name: 'axios',
              message: `Use AppServices.http. Axios is constructed only in src/core/api/adapters (ADR-0017). See ${DOCS}`,
            },
          ]
        : []),
    ],
    patterns: [
      {
        group: ['../../*'],
        message: 'Relative imports must not escape their module. Use the @/ alias.',
      },
      {
        // Production code importing a test file would pull the test framework
        // into the bundle and route around the third-party ban that the `test`
        // file category is exempt from. Shared fixtures belong in src/test/.
        group: ['*.test', '*.test.*', '**/*.test', '**/*.test.*'],
        message: 'Never import a test file. Shared fixtures belong in src/test/.',
      },
      ...(react
        ? [
            {
              group: FRAMEWORK_PACKAGES,
              message: `core/ must stay framework-free. This belongs in presentation or application/state (Zustand's vanilla store). See ${DOCS}`,
            },
          ]
        : []),
    ],
  }
}
export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      'playwright-report/**',
      'test-results/**',
      '.vite/**',
      // Machine-generated, gitignored, reproduced by `npm run generate:api`.
      // We do not own this code, so our style/architecture rules do not apply
      // to it (ADR-0014).
      'src/core/api/openapi/generated/**',
    ],
  },

  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,

  // ---------------------------------------------------------------------------
  // Language options
  // ---------------------------------------------------------------------------
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: globals.browser,
    },
  },
  {
    files: ['vite.config.ts', 'playwright.config.ts', 'e2e/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    // The ESLint config itself is plain JS and outside every TS project.
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },

  // ---------------------------------------------------------------------------
  // Correctness rules worth their runtime cost (coding-standards.md §10)
  // ---------------------------------------------------------------------------
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-console': 'error',
      'prefer-const': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[object.type='MetaProperty'][property.name='env']",
          message: `import.meta.env is only readable in src/core/configuration. Use AppServices.config. See ${DOCS}`,
        },
        {
          selector: "MemberExpression[object.name='process'][property.name='env']",
          message: `process.env is not available in the browser bundle. Use AppServices.config. See ${DOCS}`,
        },
        {
          selector: 'TSEnumDeclaration',
          message: 'Enums are not erasable syntax. Use a union of string literals.',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // React
  // ---------------------------------------------------------------------------
  // `configs.flat` holds the flat-config variants; `configs.recommended` is the
  // legacy eslintrc shape and is rejected by ESLint 10.
  reactHooks.configs.flat.recommended,
  {
    files: ['src/**/*.tsx'],
    ...reactRefresh.configs.vite,
  },

  // ---------------------------------------------------------------------------
  // Architectural boundaries (ADR-0004)
  //
  // Everything is expressed as *positive* allow policies, for two reasons:
  // the rule's default is `disallow`, and a matching `allow` anywhere in the
  // list wins over any `disallow`. So a permission that is not written here
  // does not exist. `fileInternalPath: 'index.ts'` is how "public API only"
  // is enforced — it replaces the deprecated `boundaries/entry-point` rule.
  // ---------------------------------------------------------------------------
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { boundaries },
    settings: {
      'boundaries/elements': elements,
      'boundaries/files': [{ category: 'test', pattern: '**/*.test.{ts,tsx}' }],
      'boundaries/include': ['src/**/*'],
      'boundaries/legacy-warnings': false,
      'import/resolver': {
        // Two projects is the intended setup (app vs. Node tooling), so the
        // resolver's "consider a single tsconfig" advice does not apply.
        typescript: {
          project: ['./tsconfig.app.json', './tsconfig.node.json'],
          noWarnOnMultipleProjects: true,
        },
      },
    },
    rules: {
      'boundaries/no-unknown-files': 'error',

      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          message: boundaryMessage,
          // Also check third-party imports, so the framework-free layers can be
          // held to "no external packages at all".
          checkAllOrigins: true,
          policies: [
            // ---------------- local elements ----------------

            // Entry point: mounts the application shell and nothing else.
            { from: { element: { type: 'root' } }, allow: { to: { element: { type: 'app' } } } },

            // Composition root: the only element allowed to touch adapters.
            { from: { element: { type: 'app' } }, allow: { to: { element: { type: 'app' } } } },
            {
              from: { element: { type: 'app' } },
              allow: {
                to: {
                  element: {
                    types: { anyOf: ['core', 'core-adapters', 'shared', 'feature'] },
                    fileInternalPath: 'index.ts',
                  },
                },
              },
            },

            // Core contracts compose with other core contracts only — never
            // with adapters, and never with product code.
            {
              from: { element: { type: 'core' } },
              allow: { to: { element: { type: 'core', fileInternalPath: 'index.ts' } } },
            },

            // Adapters implement contracts and may build on sibling adapters.
            {
              from: { element: { type: 'core-adapters' } },
              allow: {
                to: {
                  element: {
                    types: { anyOf: ['core', 'core-adapters'] },
                    fileInternalPath: 'index.ts',
                  },
                },
              },
            },

            // Shared code is product-neutral.
            {
              from: { element: { type: 'shared' } },
              allow: {
                to: {
                  element: {
                    types: { anyOf: ['core', 'shared'] },
                    fileInternalPath: 'index.ts',
                  },
                },
              },
            },

            // A feature's public API composes its own segments.
            {
              from: { element: { type: 'feature' } },
              allow: {
                to: {
                  element: {
                    type: 'feature-segment',
                    captured: { feature: '{{from.feature}}' },
                  },
                },
              },
            },
            {
              from: { element: { type: 'feature' } },
              allow: {
                to: {
                  element: {
                    types: { anyOf: ['core', 'shared'] },
                    fileInternalPath: 'index.ts',
                  },
                },
              },
            },

            // Domain: pure business rules. Its own domain, and nothing else.
            {
              from: { element: { type: 'feature-segment', captured: { segment: 'domain' } } },
              allow: {
                to: {
                  element: {
                    type: 'feature-segment',
                    captured: {
                      feature: '{{from.feature}}',
                      segment: 'domain',
                    },
                  },
                },
              },
              message: `Feature domain code may import nothing but its own domain. See ${DOCS}`,
            },

            // Application: use cases over ports.
            {
              from: { element: { type: 'feature-segment', captured: { segment: 'application' } } },
              allow: {
                to: {
                  element: {
                    type: 'feature-segment',
                    captured: {
                      feature: '{{from.feature}}',
                      segment: '(domain|application)',
                    },
                  },
                },
              },
            },

            // Infrastructure: adapters for this feature's ports.
            {
              from: {
                element: { type: 'feature-segment', captured: { segment: 'infrastructure' } },
              },
              allow: {
                to: {
                  element: {
                    type: 'feature-segment',
                    captured: {
                      feature: '{{from.feature}}',
                      segment: '(domain|application)',
                    },
                  },
                },
              },
            },

            // Presentation: React. Never infrastructure — wiring is composed at
            // the feature's public API, not imported by components.
            {
              from: {
                element: { type: 'feature-segment', captured: { segment: 'presentation' } },
              },
              allow: {
                to: {
                  element: {
                    type: 'feature-segment',
                    captured: {
                      feature: '{{from.feature}}',
                      segment: '(domain|application|presentation)',
                    },
                  },
                },
              },
            },

            // Every segment except domain may use core contracts and shared code.
            {
              from: {
                element: {
                  type: 'feature-segment',
                  captured: { segment: '(application|infrastructure|presentation)' },
                },
              },
              allow: {
                to: {
                  element: {
                    types: { anyOf: ['core', 'shared'] },
                    fileInternalPath: 'index.ts',
                  },
                },
              },
            },

            // Cross-feature access: public API only, and never from domain or
            // infrastructure.
            {
              from: {
                element: {
                  type: 'feature-segment',
                  captured: { segment: '(application|presentation)' },
                },
              },
              allow: { to: { element: { type: 'feature', fileInternalPath: 'index.ts' } } },
            },

            // ---------------- tests ----------------

            // Test support builds fixtures for every layer.
            {
              from: { element: { type: 'test-support' } },
              allow: {
                to: {
                  element: {
                    types: {
                      anyOf: [
                        'app',
                        'core',
                        'core-adapters',
                        'shared',
                        'feature',
                        'feature-segment',
                        'test-support',
                      ],
                    },
                  },
                },
              },
            },
            // Test files may import their test framework. Without this, the
            // framework-free layers (domain/application/infrastructure) could
            // not be unit-tested at all, because `vitest` is an external
            // package — which would defeat the point of keeping them
            // framework-free. Scoped to the `test` file category, so production
            // code in those layers keeps the full third-party ban.
            {
              from: { file: { categories: 'test' } },
              allow: { to: { module: { origin: 'external' } } },
            },
            // Node builtins (e.g. `node:http`) are classified as origin
            // 'core', distinct from 'external' — a real-transport test needs
            // one to spin up a throwaway server.
            {
              from: { file: { categories: 'test' } },
              allow: { to: { module: { origin: 'core' } } },
            },
            // Test files may use the fixtures, and may construct real adapters —
            // that is how adapter contract tests are written.
            {
              from: { file: { categories: 'test' } },
              allow: {
                to: { element: { types: { anyOf: ['test-support', 'core-adapters'] } } },
              },
            },

            // ---------------- third-party packages ----------------
            //
            // Absent from this list, and therefore banned outright: feature
            // domain/application/infrastructure. Those layers stay framework-free
            // so business logic survives technology changes.
            {
              from: {
                element: {
                  types: {
                    anyOf: [
                      'root',
                      'app',
                      'core',
                      'core-adapters',
                      'shared',
                      'feature',
                      'test-support',
                    ],
                  },
                },
              },
              allow: { to: { module: { origin: 'external' } } },
            },
            {
              from: {
                element: { type: 'feature-segment', captured: { segment: 'presentation' } },
              },
              allow: { to: { module: { origin: 'external' } } },
            },
            // One precise carve-out in the otherwise-total application ban
            // (ADR-0015): `zustand/vanilla` has no React dependency at all —
            // it is a plain store, framework-free like everything else this
            // segment is allowed to touch. The React-bound `zustand`/
            // `zustand/react` entry points stay banned here; that binding is
            // a presentation concern (already allowed above).
            {
              from: {
                element: { type: 'feature-segment', captured: { segment: 'application' } },
              },
              allow: { dependency: { source: 'zustand/vanilla' } },
            },
          ],
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // Banned direct usages (dependency-rules.md §4)
  //
  // Each capability is usable only inside the module that owns it. ESLint
  // *replaces* a rule's options rather than merging them, so every scope below
  // restates its full set — otherwise a later block would silently switch an
  // earlier ban off.
  // ---------------------------------------------------------------------------
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': ['error', ...NETWORK_GLOBALS, ...STORAGE_GLOBALS],
      'no-restricted-imports': [
        'error',
        restrictedImports({ zod: true, react: false, axios: true }),
      ],
    },
  },
  {
    // The storage adapter implements the KeyValueStorage contract.
    files: ['src/core/storage/adapters/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': ['error', ...NETWORK_GLOBALS],
    },
  },
  {
    // Core is infrastructure, not presentation: it stays framework-free so that
    // application code depending on its contracts never transitively depends on
    // React. Covers .tsx too — a component file under core/ would otherwise
    // slip past this rule entirely.
    files: ['src/core/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        restrictedImports({ zod: true, react: true, axios: true }),
      ],
    },
  },
  {
    // The validation adapter owns Zod — that is its entire purpose.
    files: ['src/core/validation/adapters/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        restrictedImports({ zod: false, react: true, axios: true }),
      ],
    },
  },
  {
    // The API adapter implements the HttpClient contract, and is the only
    // module allowed to construct an Axios instance (ADR-0017). Placed after
    // the broader `src/core/**` block above: flat config lets a later block
    // override an earlier one for files matching both, and this needs to win.
    files: ['src/core/api/adapters/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': ['error', ...STORAGE_GLOBALS],
      'no-restricted-imports': [
        'error',
        restrictedImports({ zod: true, react: true, axios: false }),
      ],
    },
  },
  {
    // Configuration parsing validates the environment with a schema.
    files: ['src/app/config/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        restrictedImports({ zod: false, react: false, axios: true }),
      ],
    },
  },
  {
    // React Hook Form's Zod resolver (ADR-0013) is a presentation-only, UX
    // shape-validation detail — it never becomes the domain model, and this
    // is the only place it is allowed to appear. domain/application/
    // infrastructure keep the full ban: see dependency-rules.md §5/§6.
    files: ['src/features/*/presentation/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        restrictedImports({ zod: false, react: false, axios: true }),
      ],
    },
  },
  {
    // Test support builds fixtures that demonstrate presentation-only
    // patterns (e.g. the RHF + Zod resolver boundary) without a real feature
    // existing to host them.
    files: ['src/test/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        restrictedImports({ zod: false, react: false, axios: true }),
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // Per-directory relaxations
  // ---------------------------------------------------------------------------
  {
    files: ['src/core/configuration/**/*.{ts,tsx}'],
    rules: {
      // This module is the single point of environment access, by design.
      'no-restricted-syntax': 'off',
    },
  },
  {
    files: ['src/core/logging/adapters/**/*.{ts,tsx}'],
    rules: {
      // The console adapter is the implementation of the Logger contract.
      'no-console': 'off',
    },
  },

  // ---------------------------------------------------------------------------
  // Tests
  // ---------------------------------------------------------------------------
  {
    files: ['src/**/*.test.{ts,tsx}', 'src/test/**/*.{ts,tsx}', 'e2e/**/*.ts'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/unbound-method': 'off',
      'no-restricted-globals': 'off',
    },
  },

  // ---------------------------------------------------------------------------
  // Tooling files run in Node, outside the browser bundle.
  // ---------------------------------------------------------------------------
  {
    files: ['vite.config.ts', 'playwright.config.ts', 'e2e/**/*.ts'],
    rules: {
      'no-restricted-syntax': 'off',
      'no-console': 'off',
    },
  },

  // Prettier owns formatting; disable every rule that would fight it. Must stay last.
  prettier,
)
