import { useId } from 'react'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Select,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
  SelectValue,
} from '@tumaet/ui-react'
import type { IFieldProps } from './field-props'

export interface IOption<Value extends string = string> {
  value: Value
  label: string
}

interface ISelectFieldProps<Value extends string> extends IFieldProps {
  options: ReadonlyArray<IOption<Value>>
  /** Shown while nothing is chosen. */
  placeholder?: string
  value: Value | null
  onChange: (value: Value) => void
}

/** Choice of one of a few fixed options. */
export const SelectField = <Value extends string>(props: ISelectFieldProps<Value>) => {
  const { label, hint, required, disabled, onBlur, error } = props
  const { options, placeholder, value, onChange } = props

  const id = useId()
  const labelId = `${id}-label`
  const messageId = `${id}-message`

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel id={labelId} htmlFor={id}>
        {label}
        {required && (
          <span className='tumaet-ui-form-field-required' aria-hidden>
            *
          </span>
        )}
      </FieldLabel>
      <Select
        items={options.map((option) => ({ key: option.value, ...option }))}
        value={value}
        onValueChange={(next) => next !== null && onChange(next)}
        disabled={disabled}
      >
        <SelectTrigger
          id={id}
          aria-labelledby={labelId}
          aria-describedby={(error ?? hint) ? messageId : undefined}
          aria-invalid={error ? true : undefined}
          aria-required={required}
          onBlur={onBlur}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectPortal>
          <SelectPositioner>
            <SelectPopup>
              <SelectList aria-labelledby={labelId} />
            </SelectPopup>
          </SelectPositioner>
        </SelectPortal>
      </Select>
      {error ? (
        <FieldError id={messageId}>{error}</FieldError>
      ) : (
        hint && <FieldDescription id={messageId}>{hint}</FieldDescription>
      )}
    </Field>
  )
}
