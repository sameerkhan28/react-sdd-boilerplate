import { useState } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router'

import { appRoutes } from './routes'

export function AppRouter() {
  // Created on first render rather than at module scope: importing a module
  // must not touch browser history (coding-standards.md §4). A state
  // initialiser runs exactly once per mount, so the router identity is stable.
  const [router] = useState(() => createBrowserRouter(appRoutes))

  return <RouterProvider router={router} />
}
