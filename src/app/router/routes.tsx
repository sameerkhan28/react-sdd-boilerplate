/**
 * Route composition.
 *
 * Features contribute routes through their public API and are spread into
 * `featureRoutes` below:
 *
 *     import { thingRoutes } from '@/features/thing'
 *     const featureRoutes: RouteObject[] = [...thingRoutes]
 *
 * The router never imports a feature's internals, and a feature never registers
 * itself by side effect (ADR-0011).
 */
import type { RouteObject } from 'react-router'

import { NotFoundRoute } from './NotFoundRoute'
import { ShellPlaceholder } from './ShellPlaceholder'

/** No product features exist yet — see docs/01-product/product-status.md. */
const featureRoutes: RouteObject[] = []

export const appRoutes: RouteObject[] = [
  {
    path: '/',
    children: [
      // Remove this placeholder when the first feature registers an index route.
      { index: true, element: <ShellPlaceholder /> },
      ...featureRoutes,
      { path: '*', element: <NotFoundRoute /> },
    ],
  },
]
