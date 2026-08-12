/**
 * Zod implementation of the `Validator` contract.
 *
 * This file and `src/app/config` are the only places in the codebase permitted
 * to import Zod (enforced by `no-restricted-imports` in eslint.config.js).
 * Replacing Zod means replacing this file — nothing else.
 */
import type { ZodType } from 'zod'

import type { ValidationIssue, Validator } from '@/core/validation'
import { invalid, valid } from '@/core/validation'

/** Zod paths may contain symbols; our contract does not. */
function toContractPath(path: readonly PropertyKey[]): readonly (string | number)[] {
  return path.map((segment) => (typeof segment === 'number' ? segment : String(segment)))
}

export function zodValidator<TValue>(schema: ZodType<TValue>): Validator<TValue> {
  return {
    validate(input: unknown) {
      const result = schema.safeParse(input)
      if (result.success) {
        return valid(result.data)
      }

      const issues: ValidationIssue[] = result.error.issues.map((zodIssue) => ({
        path: toContractPath(zodIssue.path),
        message: zodIssue.message,
        code: zodIssue.code,
      }))

      return invalid<TValue>(issues)
    },
  }
}
