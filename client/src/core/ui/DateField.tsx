import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { DatePicker, FormField } from '@tumaet/ui-react'
import { formatDate } from '@/core/utils/format'

interface IDateFieldProps {
  label: string
  hint?: ReactNode
  required?: boolean
  /** Start of the day in the time zone of the user. */
  value: Date | null
  onChange: (value: Date | null) => void
  /** First day that can be chosen. */
  min?: Date
  /** Last day that can be chosen. */
  max?: Date
}

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

/** Date without a time as YYYY-MM-DD. The surrounding form is not submitted without a valid date. */
export const DateField = (props: IDateFieldProps) => {
  const { label, hint, required = false, value, onChange, min, max } = props

  const input = useRef<HTMLInputElement>(null)
  const [isDate, setIsDate] = useState(true)

  // The calendar only offers days within the range, but any date can be typed
  let rangeError = ''
  if (value && min && value < startOfDay(min)) {
    rangeError = `Choose ${formatDate(min)} or a later day.`
  } else if (value && max && value > startOfDay(max)) {
    rangeError = `Choose ${formatDate(max)} or an earlier day.`
  }

  let error = rangeError
  if (!isDate) {
    error = 'Enter a date as YYYY-MM-DD.'
  } else if (required && !value) {
    error = 'Choose a date.'
  }

  useEffect(() => {
    input.current?.setCustomValidity(error)
  }, [error])

  return (
    <FormField
      label={label}
      hint={hint}
      required={required}
      invalid={rangeError !== ''}
      error={rangeError}
    >
      {(control) => (
        <DatePicker
          {...control}
          dateOnly
          dateFormat='YYYY-MM-DD'
          validateOnBlur
          aria-required={required || undefined}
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
