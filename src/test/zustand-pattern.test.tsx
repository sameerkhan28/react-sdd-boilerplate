/**
 * Architecture-pattern test, not a product feature: proves the documented
 * Zustand split — a framework-free vanilla store owned by (the equivalent
 * of) a feature's `application/` layer, with React binding left entirely to
 * presentation — actually holds, and that it delivers real state isolation
 * and predictable actions with zero DOM involved. See
 * frontend-architecture.md §10 and ADR-0015.
 */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createStore } from 'zustand/vanilla'
import { useStore } from 'zustand/react'

/**
 * Stands in for a feature's `application/state/` module: plain data plus
 * intentional actions, no React import anywhere in this file's store code.
 */
interface CounterState {
  readonly count: number
  increment: () => void
  reset: () => void
}

function createCounterStore(initialCount = 0) {
  return createStore<CounterState>((set) => ({
    count: initialCount,
    increment: () => {
      set((state) => ({ count: state.count + 1 }))
    },
    reset: () => {
      set({ count: initialCount })
    },
  }))
}

describe('Zustand vanilla store pattern', () => {
  it('is testable with no DOM and no React at all', () => {
    const store = createCounterStore()

    store.getState().increment()
    store.getState().increment()

    expect(store.getState().count).toBe(2)
  })

  it('keeps two store instances fully isolated', () => {
    const a = createCounterStore()
    const b = createCounterStore(100)

    a.getState().increment()

    expect(a.getState().count).toBe(1)
    expect(b.getState().count).toBe(100)
  })

  it('notifies subscribers of every state change, in order', () => {
    const store = createCounterStore()
    const seen: number[] = []
    const unsubscribe = store.subscribe((state) => {
      seen.push(state.count)
    })

    store.getState().increment()
    store.getState().increment()
    store.getState().reset()

    unsubscribe()
    expect(seen).toEqual([1, 2, 0])
  })

  it('stops notifying once unsubscribed', () => {
    const store = createCounterStore()
    const seen: number[] = []
    const unsubscribe = store.subscribe((state) => {
      seen.push(state.count)
    })

    unsubscribe()
    store.getState().increment()

    expect(seen).toEqual([])
  })
})

describe('the presentation-side React binding', () => {
  it('subscribes a component to the same vanilla store via zustand/react', async () => {
    const store = createCounterStore()
    const user = userEvent.setup()

    // Stands in for a presentation-layer hook: the only place `zustand/react`
    // is allowed to appear (dependency-rules.md §3).
    function Counter() {
      const count = useStore(store, (state) => state.count)
      return (
        <button
          type="button"
          onClick={() => {
            store.getState().increment()
          }}
        >
          count: {count}
        </button>
      )
    }

    render(<Counter />)

    expect(screen.getByRole('button')).toHaveTextContent('count: 0')

    await user.click(screen.getByRole('button'))
    await user.click(screen.getByRole('button'))

    expect(screen.getByRole('button')).toHaveTextContent('count: 2')
    // The vanilla store is the single source of truth — reading it directly
    // agrees with what the component rendered.
    expect(store.getState().count).toBe(2)
  })
})
