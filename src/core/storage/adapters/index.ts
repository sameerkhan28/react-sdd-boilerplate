/**
 * Storage implementations. The only place Web Storage APIs may be touched.
 */
import { AppError } from '@/core/errors'
import type { KeyValueStorage } from '@/core/storage'

export type WebStorageKind = 'local' | 'session'

/**
 * Resolves the Web Storage global here rather than accepting it as a parameter,
 * so that `localStorage`/`sessionStorage` never appear outside this module.
 * Returns `null` when storage is unavailable — private browsing and blocked
 * cookies both make the *access itself* throw, not just its methods.
 */
function resolveWebStorage(kind: WebStorageKind): Storage | null {
  try {
    return kind === 'local' ? localStorage : sessionStorage
  } catch {
    return null
  }
}

/**
 * Backed by `localStorage` or `sessionStorage`, falling back to memory when the
 * browser denies access.
 *
 * Reads never throw: storage can be unavailable and a missing value is
 * indistinguishable from an unreadable one for the caller's purposes. Writes do
 * throw, because losing a write silently is a bug the caller needs to know about.
 */
export function createWebStorage(kind: WebStorageKind = 'local'): KeyValueStorage {
  const storage = resolveWebStorage(kind)
  if (storage === null) {
    return createMemoryStorage()
  }

  return {
    read(key) {
      try {
        return storage.getItem(key)
      } catch {
        return null
      }
    },

    write(key, value) {
      try {
        storage.setItem(key, value)
      } catch (cause) {
        throw new AppError('storage', `Unable to persist "${key}".`, { cause })
      }
    },

    remove(key) {
      try {
        storage.removeItem(key)
      } catch {
        // Removal failing leaves a stale value at worst; nothing useful to do.
      }
    },

    keys() {
      try {
        return Object.keys(storage)
      } catch {
        return []
      }
    },
  }
}

/** In-memory storage. Used in tests, and as a fallback where Web Storage is unavailable. */
export function createMemoryStorage(initial?: Readonly<Record<string, string>>): KeyValueStorage {
  const map = new Map<string, string>(Object.entries(initial ?? {}))

  return {
    read: (key) => map.get(key) ?? null,
    write: (key, value) => {
      map.set(key, value)
    },
    remove: (key) => {
      map.delete(key)
    },
    keys: () => [...map.keys()],
  }
}
