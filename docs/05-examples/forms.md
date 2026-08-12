# How do I build a form?

Canonical example:
[`src/test/react-hook-form-pattern.test.tsx`](../../src/test/react-hook-form-pattern.test.tsx).
Background: [ADR-0013](../07-decisions/adr/0013-react-hook-form-for-forms.md), and
[dependency rules §5](../02-architecture/dependency-rules.md#5-forms-and-validation).

## What problem does this solve?

A form needs two different questions answered, and this is the boundary most commonly blurred in
React codebases: "is this input shaped correctly?" (a UX/parsing concern) and "is this input
allowed, by business policy?" (a business concern). Conflating them makes the business rule
untestable without rendering a form.

## Where does this code belong?

```text
presentation/
    ├── React Hook Form + zodResolver     ← shape validation only
    └── (calls into) domain/ Validator    ← the actual business rule, no library
```

`zod` is importable from feature `presentation/**` **specifically** for this resolver — nowhere else
outside `core/validation/adapters`/`app/config`.

## Canonical example

```tsx
const formSchema = z.object({ quantity: z.coerce.number().int().positive() }) // shape only

// A genuine business rule: plain TypeScript, tested with no form/DOM/schema library at all.
const quantityWithinStock: Rule<{ quantity: number }> = (v) =>
  v.quantity > 100 ? issue('exceeds available stock', { path: ['quantity'] }) : null
const businessValidator = fromRules([quantityWithinStock])

function ProbeForm({ onSubmit }: { onSubmit: (v: FormValues) => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(formSchema) })
  const submit = handleSubmit((values) => {
    const result = businessValidator.validate(values) // a second, separate check
    if (!result.ok) {
      setError('quantity', { type: 'business', message: result.issues[0]?.message ?? 'invalid' })
      return
    }
    onSubmit(values)
  })
  // ...
}
```

For async submission and mapping a server-side `AppError` into a form-level error, see
[error handling](./error-handling.md) — the same `setError` call is how a rejected mutation surfaces
to the user.

## What NOT to do

- Do not express a business rule as a Zod `.refine()`/`.superRefine()` — it becomes untestable
  without the form library and invisible to anything that isn't a form.
- Do not derive a domain type via `z.infer` — domain types are declared, not inferred from a schema.
- Do not write application logic that accepts `FieldErrors`, `Control`, `UseFormReturn`, or
  `ZodError` in its signature — those are presentation-only types.
- Do not import `react-hook-form` or `@hookform/resolvers` in `application/`/`domain/`.

## Why this boundary exists

The resolver proves shape validity; it cannot express "exceeds available stock" because that
requires business knowledge the schema doesn't have. Keeping the business rule as a plain function
means it is tested — and reused — with zero form/DOM/schema-library involvement, proven directly in
`react-hook-form-pattern.test.tsx`'s last test.

## What happens if we replace the underlying technology?

Replacing React Hook Form touches `presentation/` components only. Replacing Zod means one new
~40-line adapter in `core/validation/adapters`. Neither changes a business rule.
