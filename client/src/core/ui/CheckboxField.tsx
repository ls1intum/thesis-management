import type { ReactNode } from 'react'
import { useId } from 'react'
import { Checkbox, FieldError } from '@tumaet/ui-react'
import classes from './ui.module.css'

interface ICheckboxFieldProps {
  label: ReactNode
  hint?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  /** Marks a checkbox that has to be ticked. */
  required?: boolean
  onBlur?: () => void
  error?: string
}

/** Checkbox with its label next to it. */
export const CheckboxField = (props: ICheckboxFieldProps) => {
  const { label, hint, checked, onChange, disabled, required, onBlur, error } = props

  const id = useId()
  const messageId = `${id}-message`

  return (
    <div className={classes.checkboxField}>
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        required={required}
        aria-describedby={(error ?? hint) ? messageId : undefined}
        aria-invalid={error ? true : undefined}
        onBlur={onBlur}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      <label htmlFor={id}>
        {label}
        {required && (
          <span className='tumaet-ui-form-field-required' aria-hidden>
            *
          </span>
        )}
      </label>
      {error ? (
        <FieldError id={messageId} className={classes.checkboxMessage}>
          {error}
        </FieldError>
      ) : (
        hint && (
          <p id={messageId} className={`${classes.checkboxMessage} ${classes.checkboxHint}`}>
            {hint}
          </p>
        )
      )}
    </div>
  )
}
