import type { ReactNode } from 'react'
import { useId } from 'react'
import { ToggleSwitch } from '@tumaet/ui-react'
import classes from './ui.module.css'

interface ISwitchFieldProps {
  label: ReactNode
  hint?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

/** Setting that takes effect when it is switched. In a form with a save button, use `CheckboxField`. */
export const SwitchField = ({ label, hint, checked, onChange, disabled }: ISwitchFieldProps) => {
  const id = useId()
  const hintId = `${id}-hint`

  return (
    <div className={classes.switchField}>
      <div>
        <label htmlFor={id}>{label}</label>
        {hint && (
          <p id={hintId} className={classes.checkboxHint}>
            {hint}
          </p>
        )}
      </div>
      <ToggleSwitch
        id={id}
        checked={checked}
        disabled={disabled}
        aria-describedby={hint ? hintId : undefined}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
    </div>
  )
}
