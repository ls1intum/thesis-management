import type { ReactNode } from 'react'

/** What all fields have in common. `useForm().field(…)` provides `value`, `onChange`, `onBlur` and `error`. */
export interface IFieldProps {
  label: string
  /** Help below the field, replaced by the message while there is one. */
  hint?: ReactNode
  /** Marks the field and tells screen readers. The form says what is missing when it is submitted. */
  required?: boolean
  disabled?: boolean
  onBlur?: () => void
  /** What is wrong with the value. */
  error?: string
}
