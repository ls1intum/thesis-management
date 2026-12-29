import type { InputHTMLAttributes } from 'react'
import { FormField, Input } from '@tumaet/ui-react'
import type { IFieldProps } from './field-props'

interface ITextFieldProps
  extends
    IFieldProps,
    Pick<
      InputHTMLAttributes<HTMLInputElement>,
      'type' | 'inputMode' | 'placeholder' | 'maxLength' | 'autoComplete' | 'readOnly'
    > {
  value: string
  onChange: (value: string) => void
}

/** One line of text. */
export const TextField = (props: ITextFieldProps) => {
  const { label, hint, required, error, value, onChange, ...rest } = props

  return (
    <FormField label={label} hint={hint} required={required} invalid={Boolean(error)} error={error}>
      {(control) => (
        <Input
          {...rest}
          {...control}
          aria-required={required}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FormField>
  )
}
