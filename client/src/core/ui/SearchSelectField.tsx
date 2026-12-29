import { Combobox } from '@tumaet/ui-react'
import { ignoresEscape } from './combobox'
import { ComboboxFrame } from './ComboboxFrame'
import type { IFieldProps } from './field-props'
import type { IOption } from './SelectField'
import classes from './ui.module.css'

export interface ISearchOption<Value extends string = string> extends IOption<Value> {
  /** Shown below the label in the list. */
  description?: string
}

interface ISearchSelectFieldProps<Value extends string> extends IFieldProps {
  options: ReadonlyArray<ISearchOption<Value>>
  placeholder?: string
  value: Value | null
  /** `null` when the choice was removed, which is only possible if it is not required. */
  onChange: (value: Value | null) => void
}

/** Choice of one of many options, which are found by typing. */
export const SearchSelectField = <Value extends string>(props: ISearchSelectFieldProps<Value>) => {
  const { options, value, onChange, disabled, ...frame } = props
  const find = (key: Value) => options.find((option) => option.value === key)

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
      // Without its option, such as while the options are loading, the library would show the value, often an ID
      itemToStringLabel={(key) => find(key)?.label ?? ''}
      renderItem={({ value: key, label }) => {
        const description = find(key)?.description
        return (
          <>
            {label}
            {description && <span className={classes.optionDescription}>{description}</span>}
          </>
        )
      }}
    >
      <ComboboxFrame {...frame} clearable={!props.required} />
    </Combobox>
  )
}
