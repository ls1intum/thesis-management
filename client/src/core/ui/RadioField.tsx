import type { ReactNode } from 'react'
import { useId } from 'react'
import { FieldError, RadioButton, RadioGroup } from '@tumaet/ui-react'
import type { IFieldProps } from './field-props'
import type { IOption } from './SelectField'
import classes from './ui.module.css'

interface IRadioFieldProps<Value extends string> extends IFieldProps {
  options: ReadonlyArray<IOption<Value> & { hint?: ReactNode }>
  value: Value | null
  onChange: (value: Value) => void
}

/** Choice of one of a few options that need to be read before choosing. */
export const RadioField = <Value extends string>(props: IRadioFieldProps<Value>) => {
  const { label, hint, required, disabled, onBlur, error, options, value, onChange } = props

  const id = useId()
  const messageId = `${id}-message`

  return (
    <RadioGroup<Value>
      name={id}
      className={classes.radioField}
      aria-labelledby={`${id}-label`}
      aria-describedby={(error ?? hint) ? messageId : undefined}
      aria-invalid={error ? true : undefined}
      required={required}
      disabled={disabled}
      value={value}
      onValueChange={(next) => onChange(next)}
      onBlur={onBlur}
    >
      <legend id={`${id}-label`}>
        {label}
        {required && (
          <span className='tumaet-ui-form-field-required' aria-hidden>
            *
          </span>
        )}
      </legend>
      {options.map((option) => (
        <label key={option.value} className={classes.radioOption}>
          <RadioButton value={option.value} />
          <span>
            {option.label}
            {option.hint && <span className={classes.checkboxHint}>{option.hint}</span>}
          </span>
        </label>
      ))}
      {error ? (
        <FieldError id={messageId}>{error}</FieldError>
      ) : (
        hint && (
          <p id={messageId} className={classes.checkboxHint}>
            {hint}
          </p>
        )
      )}
    </RadioGroup>
  )
}
