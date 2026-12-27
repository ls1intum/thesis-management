import { useEffect, useRef, useState } from 'react'
import { DatePicker, FormField } from '@tumaet/ui-react'
import { formatDate } from '@/core/utils/format'
import type { IFieldProps } from './field-props'

interface IDateFieldProps extends IFieldProps {
  /** Start of the day in the time zone of the user. */
  value: Date | null
  onChange: (value: Date | null) => void
  /** First day that can be chosen. */
  min?: Date
  /** Last day that can be chosen. */
  max?: Date
}

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

/**
 * Date without a time as YYYY-MM-DD. The browser does not submit a form with text that is not a date or
 * with a day out of range. Whether a date is missing is up to the form, as with all fields.
 */
export const DateField = (props: IDateFieldProps) => {
  const { label, hint, required, disabled, value, onChange, onBlur, min, max } = props

  const input = useRef<HTMLInputElement>(null)
  const [isDate, setIsDate] = useState(true)

  // The calendar only offers days within the range, but any date can be typed
  let rangeError = ''
  if (value && min && value < startOfDay(min)) {
    rangeError = `Choose ${formatDate(min)} or a later day.`
  } else if (value && max && value > startOfDay(max)) {
    rangeError = `Choose ${formatDate(max)} or an earlier day.`
  }

  const inputError = isDate ? rangeError : 'Enter a date as YYYY-MM-DD.'
  const error = rangeError || props.error

  useEffect(() => {
    input.current?.setCustomValidity(inputError)
  }, [inputError])

  return (
    <FormField label={label} hint={hint} required={required} invalid={Boolean(error)} error={error}>
      {(control) => (
        <DatePicker
          {...control}
          dateOnly
          dateFormat='YYYY-MM-DD'
          validateOnBlur
          aria-required={required}
          disabled={disabled}
          onBlur={() => onBlur?.()}
          min={min}
          max={max}
          value={value}
          onValueChange={onChange}
          onInputValidityChange={setIsDate}
          inputRef={input}
        />
      )}
    </FormField>
  )
}
