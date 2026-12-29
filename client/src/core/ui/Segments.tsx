import { SelectButton } from '@tumaet/ui-react'
import type { IOption } from './SelectField'

interface ISegmentsProps<Value extends string> {
  /** Says to screen readers what is chosen. */
  label: string
  options: ReadonlyArray<IOption<Value>>
  value: Value
  onChange: (value: Value) => void
  size?: 'small' | 'default'
  disabled?: boolean
  className?: string
}

/** Choice between a few views or values that are all visible. One of them is always chosen. */
export const Segments = <Value extends string>(props: ISegmentsProps<Value>) => {
  const { label, options, value, onChange, size = 'small', disabled, className } = props

  return (
    <SelectButton<Value>
      aria-label={label}
      size={size}
      disabled={disabled}
      className={className}
      items={options.map((option) => ({ value: option.value, label: option.label }))}
      value={[value]}
      // Clicking the chosen one again would clear the choice
      onValueChange={([next]) => next && onChange(next)}
    />
  )
}
