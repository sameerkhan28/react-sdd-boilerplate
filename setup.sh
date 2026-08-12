#!/usr/bin/env bash
#
# Developer setup for the React frontend foundation.
#
# Goal: `git clone && cd && ./setup.sh` produces a working, validated checkout.
#
# Properties:
#   - idempotent      running it again is always safe
#   - non-destructive never overwrites .env.local or any developer-specific file
#   - failure-aware   stops at the first failure and says how to re-run that step
#   - honest          never hides an error or fakes success
#
# Usage: ./setup.sh [--skip-validation] [--with-e2e] [--ci] [--help]

set -o errexit
set -o nounset
set -o pipefail

readonly SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}"

# --- Presentation ------------------------------------------------------------

if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  readonly C_RESET=$'\033[0m'
  readonly C_BOLD=$'\033[1m'
  readonly C_RED=$'\033[31m'
  readonly C_GREEN=$'\033[32m'
  readonly C_YELLOW=$'\033[33m'
  readonly C_BLUE=$'\033[34m'
else
  readonly C_RESET='' C_BOLD='' C_RED='' C_GREEN='' C_YELLOW='' C_BLUE=''
fi

STEP_NUMBER=0
CURRENT_STEP=''
CURRENT_HINT=''

step() {
  STEP_NUMBER=$((STEP_NUMBER + 1))
  CURRENT_STEP="$1"
  CURRENT_HINT="${2:-}"
  printf '\n%s[%d/%d] %s%s\n' "${C_BOLD}${C_BLUE}" "${STEP_NUMBER}" "${TOTAL_STEPS}" "${CURRENT_STEP}" "${C_RESET}"
}

ok()   { printf '%s  ✓%s %s\n' "${C_GREEN}" "${C_RESET}" "$1"; }
info() { printf '    %s\n' "$1"; }
warn() { printf '%s  ! %s%s\n' "${C_YELLOW}" "$1" "${C_RESET}"; }

die() {
  printf '\n%s  ✗ %s%s\n' "${C_RED}${C_BOLD}" "$1" "${C_RESET}" >&2
  [ -n "${2:-}" ] && printf '\n    %s\n' "$2" >&2
  exit 1
}

# Reports which step failed, so an unexpected error is never silent.
on_error() {
  local exit_code=$?
  printf '\n%s  ✗ Setup failed during: %s%s\n' "${C_RED}${C_BOLD}" "${CURRENT_STEP:-startup}" "${C_RESET}" >&2
  if [ -n "${CURRENT_HINT}" ]; then
    printf '\n    Re-run just this step with:\n      %s\n' "${CURRENT_HINT}" >&2
  fi
  printf '\n    Nothing was rolled back; fix the cause and run ./setup.sh again.\n\n' >&2
  exit "${exit_code}"
}
trap on_error ERR

# --- Options -----------------------------------------------------------------

SKIP_VALIDATION=false
WITH_E2E=false
CI_MODE=false

usage() {
  cat <<'USAGE'
Usage: ./setup.sh [options]

  --skip-validation  Install dependencies and environment only. Fastest path to
                     a running dev server; skips lint/typecheck/test/build.
  --with-e2e         Also download the Playwright Chromium browser (~150 MB).
  --ci               Non-interactive, strict lockfile install, no prompts.
  -h, --help         Show this message.

Safe to run repeatedly. Never overwrites an existing .env.local.
USAGE
}

while [ $# -gt 0 ]; do
  case "$1" in
    --skip-validation) SKIP_VALIDATION=true ;;
    --with-e2e)        WITH_E2E=true ;;
    --ci)              CI_MODE=true ;;
    -h|--help)         usage; exit 0 ;;
    *)                 usage >&2; die "Unknown option: $1" ;;
  esac
  shift
done

if [ "${SKIP_VALIDATION}" = true ]; then
  readonly TOTAL_STEPS=4
else
  readonly TOTAL_STEPS=12
fi

printf '%s\nReact frontend foundation — setup%s\n' "${C_BOLD}" "${C_RESET}"

# --- 1. Prerequisites --------------------------------------------------------

step 'Checking prerequisites'

command -v node >/dev/null 2>&1 || die \
  'Node.js is not installed or not on PATH.' \
  'Install the version in .nvmrc (see https://nodejs.org), then re-run ./setup.sh'

command -v npm >/dev/null 2>&1 || die \
  'npm is not installed or not on PATH.' \
  'npm ships with Node.js. Reinstall Node.js, then re-run ./setup.sh'

NODE_VERSION="$(node --version)"
NODE_MAJOR="$(printf '%s' "${NODE_VERSION#v}" | cut -d. -f1)"
NODE_MINOR="$(printf '%s' "${NODE_VERSION#v}" | cut -d. -f2)"
NPM_VERSION="$(npm --version)"
NPM_MAJOR="$(printf '%s' "${NPM_VERSION}" | cut -d. -f1)"

# Must match "engines" in package.json: ^20.19.0 || ^22.13.0 || >=24.0.0
node_version_supported() {
  case "${NODE_MAJOR}" in
    20) [ "${NODE_MINOR}" -ge 19 ] ;;
    22) [ "${NODE_MINOR}" -ge 13 ] ;;
    *)  [ "${NODE_MAJOR}" -ge 24 ] ;;
  esac
}

if ! node_version_supported; then
  die "Node ${NODE_VERSION} is not supported (need ^20.19 || ^22.13 || >=24)." \
      "If you use nvm:  nvm install && nvm use    (.nvmrc pins $(cat .nvmrc 2>/dev/null || echo 'the tested version'))"
fi

[ "${NPM_MAJOR}" -ge 10 ] || die "npm ${NPM_VERSION} is too old (need >= 10)." 'Upgrade with: npm install -g npm@latest'

ok "Node ${NODE_VERSION}"
ok "npm ${NPM_VERSION}"

if [ -f .nvmrc ]; then
  PINNED="$(tr -d '[:space:]' < .nvmrc)"
  if [ "${NODE_VERSION#v}" != "${PINNED}" ]; then
    info "Note: .nvmrc pins ${PINNED}; you are on ${NODE_VERSION#v}. Both are supported."
  fi
fi

# --- 2. Dependencies ---------------------------------------------------------

step 'Installing dependencies' 'npm install'

# `npm ci` is reproducible but requires the lockfile to match package.json
# exactly, and it deletes node_modules. Fall back rather than fail the setup.
if [ ! -f package-lock.json ]; then
  warn 'No package-lock.json found; using npm install.'
  npm install --no-audit --no-fund
elif [ "${CI_MODE}" = true ]; then
  npm ci --no-audit --no-fund
elif npm ci --no-audit --no-fund 2>/dev/null; then
  :
else
  warn 'Lockfile is out of sync with package.json; falling back to npm install.'
  npm install --no-audit --no-fund
fi

ok 'Dependencies installed'

# --- 3. Local environment ----------------------------------------------------

step 'Configuring local environment'

if [ ! -f .env.example ]; then
  die '.env.example is missing.' 'It is the documented source of truth for configuration; restore it from version control.'
fi

if [ -f .env.local ]; then
  ok '.env.local already exists — left untouched'
  # Surface drift instead of silently editing a developer's file.
  MISSING_KEYS=''
  while IFS= read -r key; do
    grep -q "^[[:space:]]*${key}=" .env.local 2>/dev/null || MISSING_KEYS="${MISSING_KEYS} ${key}"
  done < <(grep -oE '^[A-Z_][A-Z0-9_]*=' .env.example | tr -d '=')

  if [ -n "${MISSING_KEYS}" ]; then
    warn "Your .env.local is missing:${MISSING_KEYS}"
    info 'Compare it with .env.example. Defaults apply to anything optional.'
  fi
else
  cp .env.example .env.local
  ok 'Created .env.local from .env.example'
  info 'Review it before running against a real backend.'
fi

# --- 4. Playwright browsers (optional) ---------------------------------------

step 'Checking end-to-end test browsers'

if [ "${WITH_E2E}" = true ]; then
  info 'Downloading Chromium for Playwright (this can take a few minutes)...'
  npx playwright install --with-deps chromium
  ok 'Chromium installed'
else
  info 'Skipped (large download). Install when you need E2E:'
  info '  npm run test:e2e:install'
fi

if [ "${SKIP_VALIDATION}" = true ]; then
  printf '\n%s%sSetup complete (validation skipped).%s\n\n' "${C_BOLD}" "${C_GREEN}" "${C_RESET}"
  printf '  Start the dev server:  npm run dev\n'
  printf '  Run the full gates:    npm run validate\n\n'
  exit 0
fi

# --- 5-12. Quality gates ------------------------------------------------------

step 'Checking formatting' 'npm run format:check   (fix with: npm run format)'
npm run --silent format:check
ok 'Formatting is consistent'

step 'Linting' 'npm run lint   (auto-fixable issues: npm run lint:fix)'
npm run --silent lint
ok 'No lint errors'

step 'Verifying architecture (boundaries + dependency policy)' 'npm run verify:architecture'
npm run --silent verify:architecture

step 'Verifying OpenAPI generation' 'npm run verify:openapi'
npm run --silent verify:openapi

step 'Type checking' 'npm run typecheck'
npm run --silent typecheck
ok 'Types are sound'

step 'Checking for dead code' 'npm run deadcode'
npm run --silent deadcode
ok 'No unused files, exports or dependencies'

step 'Running tests' 'npm test'
npm run --silent test
ok 'Tests passed'

step 'Building for production' 'npm run build'
npm run --silent build >/dev/null
ok 'Production build succeeded'

# --- Done --------------------------------------------------------------------

trap - ERR

cat <<EOF

${C_BOLD}${C_GREEN}Setup complete. Everything is green.${C_RESET}

  ${C_BOLD}Next steps${C_RESET}
    npm run dev            start the dev server
    npm run test:watch     run tests in watch mode
    npm run validate       run every quality gate (what CI runs)

  ${C_BOLD}Read first${C_RESET}
    docs/01-product/product-status.md            why there is no product UI yet
    docs/02-architecture/frontend-architecture.md the layers and boundaries
    docs/04-engineering/onboarding.md             the rest of the tour

EOF
