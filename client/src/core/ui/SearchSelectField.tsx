import { Combobox } from '@tumaet/ui-react'
import { ignoresEscape } from './combobox'
import { ComboboxFrame } from './ComboboxFrame'
import type { IFieldProps } from './field-props'
import type { IOption } from './SelectField'

interface ISearchSelectFieldProps<Value extends string> extends IFieldProps {
  options: ReadonlyArray<IOption<Value>>
  placeholder?: string
  value: Value | null
  /** `null` when the choice was removed, which is only possible if it is not required. */
  onChange: (value: Value | null) => void
}

/** Choice of one of many options, which are found by typing. */
export const SearchSelectField = <Value extends string>(props: ISearchSelectFieldProps<Value>) => {
  const { options, value, onChange, disabled, ...frame } = props

  return (
    <Combobox
      items={options.map((option) => ({ key: option.value, ...option }))}
      value={value}
      onValueChange={(next, details) => {
        if (!ignoresEscape(details) && (next !== null || !props.required)) {
          onChange(next)
        }
      }}
      disabled={disabled}
    >
      <ComboboxFrame {...frame} clearable={!props.required} />
    </Combobox>
  )
}
