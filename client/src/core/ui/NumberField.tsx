import { FormField } from '@tumaet/ui-react'
import type { IFieldProps } from './field-props'
import { NumberInput } from './NumberInput'

interface INumberFieldProps extends IFieldProps {
  min?: number
  max?: number
  step?: number
  placeholder?: string
  /** `null` while the field is empty. */
  value: number | null
  onChange: (value: number | null) => void
}

export const NumberField = (props: INumberFieldProps) => {
  const { label, hint, required, error, value, onChange, ...rest } = props

  return (
    <FormField label={label} hint={hint} required={required} invalid={Boolean(error)} error={error}>
      {(control) => (
        <NumberInput
          {...rest}
          {...control}
          aria-required={required}
          value={value}
          onValueChange={onChange}
        />
      )}
    </FormField>
  )
}
