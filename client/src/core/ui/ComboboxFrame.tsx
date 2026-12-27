import {
  ComboboxChips,
  ComboboxClear,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxTrigger,
  FormField,
} from '@tumaet/ui-react'
import type { IFieldProps } from './field-props'

interface IComboboxFrameProps extends IFieldProps {
  placeholder?: string
  /** Shows the chosen options as chips in front of the text. */
  multiple?: boolean
  clearable?: boolean
  /** Shown instead of the options when there are none. */
  emptyMessage?: string
}

/** Label, text field, list and messages inside a `Combobox` of the library. */
export const ComboboxFrame = (props: IComboboxFrameProps) => {
  const { label, hint, required, error, onBlur } = props
  const { placeholder, multiple = false, clearable = false, emptyMessage } = props

  return (
    <FormField label={label} hint={hint} required={required} invalid={Boolean(error)} error={error}>
      {(control) => {
        const controls = (
          <>
            <ComboboxInput
              {...control}
              aria-required={required}
              placeholder={placeholder}
              onBlur={onBlur}
            />
            {clearable && <ComboboxClear />}
            <ComboboxTrigger />
          </>
        )
        return (
          <>
            <ComboboxInputGroup>
              {multiple ? <ComboboxChips>{controls}</ComboboxChips> : controls}
            </ComboboxInputGroup>
            <ComboboxPortal>
              <ComboboxPositioner>
                <ComboboxPopup>
                  <ComboboxList aria-label={label} emptyMessage={emptyMessage} />
                </ComboboxPopup>
              </ComboboxPositioner>
            </ComboboxPortal>
          </>
        )
      }}
    </FormField>
  )
}
