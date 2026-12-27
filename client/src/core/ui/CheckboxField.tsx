import { useId } from 'react'
import { Checkbox } from '@tumaet/ui-react'
import classes from './ui.module.css'

interface ICheckboxFieldProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

/** Checkbox with its label next to it. */
export const CheckboxField = ({ label, checked, onChange, disabled }: ICheckboxFieldProps) => {
  const id = useId()

  return (
    <div className={classes.checkboxField}>
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      <label htmlFor={id}>{label}</label>
    </div>
  )
}
