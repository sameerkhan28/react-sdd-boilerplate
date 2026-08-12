/**
 * Key/value persistence contract.
 *
 * The port deals in strings only, because that is the lowest common denominator
 * across Web Storage, IndexedDB wrappers, cookies, and in-memory fakes. Typed
 * access is provided by `createJsonStore`, which validates on read through the
 * `Validator` contract — so a value written by an older version of the app can
 * never be trusted blindly.
 */
import { AppError } from '@/core/errors'
import type { Validator } from '@/core/validation'

export interface KeyValueStorage {
  /** Returns the stored string, or `null` when absent or unreadable. */
  read(key: string): string | null
  /** Throws `AppError` of kind `storage` when persistence fails (e.g. quota). */
  write(key: string, value: string): void
  remove(key: string): void
  /** Keys currently held. Order is not guaranteed. */
  keys(): readonly string[]
}

export interface JsonStore<TValue> {
  /** Returns `null` when absent, unparseable, or failing validation. */
  read(): TValue | null
  write(value: TValue): void
  clear(): void
}

/**
 * Typed access to a single key. Invalid or corrupt values read as `null` rather
 * than throwing: persisted data is untrusted input, and a stale shape must not
 * crash the application.
 */
export function createJsonStore<TValue>(
  storage: KeyValueStorage,
  key: string,
  validator: Validator<TValue>,
): JsonStore<TValue> {
  return {
    read() {
      const raw = storage.read(key)
      if (raw === null) {
        return null
      }

      let parsed: unknown
      try {
        parsed = JSON.parse(raw)
      } catch {
        return null
      }

      const result = validator.validate(parsed)
      return result.ok ? result.value : null
    },

    write(value) {
      let serialized: string
      try {
        serialized = JSON.stringify(value)
      } catch (cause) {
        throw new AppError('storage', `Value for "${key}" is not serializable.`, { cause })
      }
      storage.write(key, serialized)
    },

    clear() {
      storage.remove(key)
    },
  }
}
