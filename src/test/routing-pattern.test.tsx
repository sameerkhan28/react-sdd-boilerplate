/**
 * Architecture-pattern test, not a product feature: proves the documented
 * routing boundary (ADR-0011) — route params and navigation are read with
 * React Router's own hooks directly in presentation, with no wrapper, and
 * application/domain logic never references a URL or a router type at all.
 * See frontend-architecture.md §6.1 and ADR-0011.
 *
 * Route-level loaders/`errorElement` are deliberately not demonstrated here:
 * this architecture keeps server-state fetching in TanStack Query
 * (`tanstack-query-pattern.test.tsx`) and error rendering in a React error
 * boundary (`RootErrorFallback`), not in the router — see ADR-0011's
 * "negative consequences" and frontend-architecture.md §8.
 */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMemoryRouter, Link, RouterProvider, useNavigate, useParams } from 'react-router'

/**
 * Stands in for a feature's `application/` layer: takes a plain string, the
 * same as if it had been called from anywhere else in the codebase. No
 * `react-router` import, no `Params` type, no concept of "the current route."
 */
function describeProbe(id: string): string {
  return `probe #${id}`
}

/** Stands in for a feature route component: reads the param, calls application/ with a plain value. */
function ProbeRoute() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  return (
    <div>
      <p>{describeProbe(id ?? 'unknown')}</p>
      <button
        type="button"
        onClick={() => {
          void navigate('/')
        }}
      >
        Back
      </button>
    </div>
  )
}

function IndexRoute() {
  return (
    <nav>
      <Link to="/probes/42">Open probe 42</Link>
    </nav>
  )
}

function renderProbeRouter(initialPath = '/') {
  const router = createMemoryRouter(
    [
      { path: '/', element: <IndexRoute /> },
      { path: '/probes/:id', element: <ProbeRoute /> },
    ],
    { initialEntries: [initialPath] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('route params and navigation, read directly by presentation', () => {
  it('renders the index route and navigates via a Link to a parameterised route', async () => {
    const user = userEvent.setup()
    renderProbeRouter('/')

    await user.click(screen.getByRole('link', { name: 'Open probe 42' }))

    expect(await screen.findByText('probe #42')).toBeInTheDocument()
  })

  it('resolves a route param directly from the URL on first render', () => {
    renderProbeRouter('/probes/7')

    expect(screen.getByText('probe #7')).toBeInTheDocument()
  })

  it('navigates programmatically via useNavigate', async () => {
    const user = userEvent.setup()
    renderProbeRouter('/probes/7')

    await user.click(screen.getByRole('button', { name: 'Back' }))

    expect(await screen.findByRole('link', { name: 'Open probe 42' })).toBeInTheDocument()
  })

  it('is a plain function, callable and testable with zero router involved', () => {
    // The point of ADR-0011: this line needs no render, no MemoryRouter, and
    // no route config — proof that application logic has no concept of a URL.
    expect(describeProbe('42')).toBe('probe #42')
  })
})
