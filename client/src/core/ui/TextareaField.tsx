import type { CSSProperties } from 'react'
import { FormField, Textarea } from '@tumaet/ui-react'
import type { IFieldProps } from './field-props'
import classes from './ui.module.css'

interface ITextareaFieldProps extends IFieldProps {
  /** Height at the start. The field grows with its text. */
  rows?: number
  placeholder?: string
  maxLength?: number
  value: string
  onChange: (value: string) => void
}

/** Several lines of plain text. */
export const TextareaField = (props: ITextareaFieldProps) => {
  const { label, hint, required, error, rows = 3, value, onChange, ...rest } = props

  return (
    <FormField label={label} hint={hint} required={required} invalid={Boolean(error)} error={error}>
      {(control) => (
        <Textarea
          {...rest}
          {...control}
          rows={rows}
          className={classes.textarea}
          style={{ '--rows': rows } as CSSProperties}
          aria-required={required}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FormField>
  )
}
