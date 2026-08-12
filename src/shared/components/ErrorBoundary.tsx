/**
 * Generic error boundary.
 *
 * The only class component in the codebase: React provides no hook equivalent.
 * It is deliberately unopinionated — the caller supplies the fallback, because
 * what a user should see when something breaks is a product decision (TBD).
 */
import type { ErrorInfo, ReactNode } from 'react'
import { Component } from 'react'

import type { AppError } from '@/core/errors'
import { toAppError } from '@/core/errors'

export interface ErrorBoundaryProps {
  /** Rendered instead of `children` after an error. `reset` clears the error state. */
  readonly fallback: (error: AppError, reset: () => void) => ReactNode
  /** Reporting hook. Wire this to the injected logger at the composition root. */
  readonly onError?: (error: AppError, componentStack: string | null) => void
  readonly children: ReactNode
}

interface ErrorBoundaryState {
  readonly error: AppError | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error: toAppError(error) }
  }

  override componentDidCatch(error: unknown, errorInfo: ErrorInfo): void {
    this.props.onError?.(toAppError(error), errorInfo.componentStack ?? null)
  }

  private readonly reset = (): void => {
    this.setState({ error: null })
  }

  override render(): ReactNode {
    const { error } = this.state
    return error === null ? this.props.children : this.props.fallback(error, this.reset)
  }
}
