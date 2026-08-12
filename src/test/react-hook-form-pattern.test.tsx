/**
 * Architecture-pattern test, not a product feature: proves the documented
 * React Hook Form + Zod boundary actually holds — the resolver validates the
 * form's *shape*, a genuine *business rule* is expressed and tested with no
 * form/DOM/schema library at all, and the two remain separate even inside one
 * component. See dependency-rules.md §5/§6 and ADR-0013.
 */
import { zodResolver } from '@hookform/resolvers/zod'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import type { Rule } from '@/core/validation'
import { fromRules, issue } from '@/core/validation'

/** Presentation-only: does this look like a valid quantity? Not a business rule. */
const formSchema = z.object({ quantity: z.coerce.number().int().positive() })
type FormValues = z.infer<typeof formSchema>

/**
 * A genuine business rule: plain TypeScript, no schema library, no form
 * library — testable on its own (see the last case below). This is what the
 * `Validator` abstraction stays authoritative for; the resolver above never
 * expresses this, and this rule never imports Zod or React Hook Form.
 */
const quantityWithinStock: Rule<{ quantity: number }> = (value) =>
  value.quantity > 100 ? issue('exceeds available stock', { path: ['quantity'] }) : null

const businessValidator = fromRules([quantityWithinStock])

function ProbeForm({ onSubmit }: { onSubmit: (values: FormValues) => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(formSchema) })

  const submit = handleSubmit((values) => {
    // The resolver has already proven `values` is shape-valid. Business
    // policy is a separate, later question, answered by a rule the resolver
    // could not have expressed.
    const businessResult = businessValidator.validate(values)
    if (!businessResult.ok) {
      setError('quantity', {
        type: 'business',
        message: businessResult.issues[0]?.message ?? 'invalid',
      })
      return
    }
    onSubmit(values)
  })

  return (
    <form
      onSubmit={(event) => {
        void submit(event)
      }}
    >
      <label htmlFor="quantity">Quantity</label>
      <input id="quantity" {...register('quantity')} />
      {errors.quantity && <p role="alert">{errors.quantity.message}</p>}
      <button type="submit">Submit</button>
    </form>
  )
}

describe('React Hook Form + Zod resolver boundary', () => {
  it('blocks submission on a shape violation, without calling the handler', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<ProbeForm onSubmit={onSubmit} />)

    await user.type(screen.getByLabelText('Quantity'), '-1')
    await user.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('calls the handler with parsed, shape-valid data', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<ProbeForm onSubmit={onSubmit} />)

    await user.type(screen.getByLabelText('Quantity'), '5')
    await user.click(screen.getByRole('button', { name: 'Submit' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ quantity: 5 })
    })
  })

  it('blocks submission on a business-rule violation the schema cannot express', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<ProbeForm onSubmit={onSubmit} />)

    // Shape-valid (a positive integer) but violates the business rule.
    await user.type(screen.getByLabelText('Quantity'), '500')
    await user.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/exceeds available stock/i)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('tests the business rule with no form, no DOM, and no schema library', () => {
    expect(businessValidator.validate({ quantity: 50 }).ok).toBe(true)

    const result = businessValidator.validate({ quantity: 200 })
    expect(result.ok).toBe(false)
    expect(!result.ok && result.issues[0]?.message).toBe('exceeds available stock')
  })
})
