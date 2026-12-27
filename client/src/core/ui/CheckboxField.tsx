import type { ReactNode } from 'react'
import { useId } from 'react'
import { Checkbox } from '@tumaet/ui-react'
import classes from './ui.module.css'

interface ICheckboxFieldProps {
  label: ReactNode
  hint?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

/** Checkbox with its label next to it. */
export const CheckboxField = (props: ICheckboxFieldProps) => {
  const { label, hint, checked, onChange, disabled } = props

  const id = useId()
  const hintId = `${id}-hint`

  return (
    <div className={classes.checkboxField}>
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        aria-describedby={hint ? hintId : undefined}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p id={hintId} className={classes.checkboxHint}>
          {hint}
        </p>
      )}
    </div>
  )
}
