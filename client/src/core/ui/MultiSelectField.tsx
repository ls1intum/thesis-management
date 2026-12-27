import { Combobox } from '@tumaet/ui-react'
import { ignoresEscape } from './combobox'
import { ComboboxFrame } from './ComboboxFrame'
import type { IFieldProps } from './field-props'
import type { IOption } from './SelectField'

interface IMultiSelectFieldProps<Value extends string> extends IFieldProps {
  options: ReadonlyArray<IOption<Value>>
  placeholder?: string
  value: readonly Value[]
  onChange: (value: Value[]) => void
}

/** Choice of any number of options, which are found by typing. */
export const MultiSelectField = <Value extends string>(props: IMultiSelectFieldProps<Value>) => {
  const { options, value, onChange, disabled, placeholder, ...frame } = props

  // The library cannot show a choice without its option, such as a thesis type that is not configured any more
  const missing = value.filter((chosen) => !options.some((option) => option.value === chosen))
  const items = [...options, ...missing.map((chosen) => ({ value: chosen, label: chosen }))]

  return (
    <Combobox
      multiple
      items={items.map((option) => ({ key: option.value, ...option }))}
      value={value}
      onValueChange={(next, details) => !ignoresEscape(details) && onChange(next)}
      disabled={disabled}
    >
      <ComboboxFrame
        {...frame}
        multiple
        clearable
        placeholder={value.length === 0 ? placeholder : undefined}
      />
    </Combobox>
  )
}
