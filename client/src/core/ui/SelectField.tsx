import type { ReactNode } from 'react'
import { useId } from 'react'
import {
  Field,
  FieldDescription,
  FieldLabel,
  Select,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
  SelectValue,
} from '@tumaet/ui-react'

interface ISelectFieldProps<Value extends string> {
  label: string
  hint?: ReactNode
  options: ReadonlyArray<{ value: Value; label: string }>
  value: Value
  onChange: (value: Value) => void
}

/** Choice of one of a few fixed options, one of which is always selected. */
export const SelectField = <Value extends string>(props: ISelectFieldProps<Value>) => {
  const { label, hint, options, value, onChange } = props

  const id = useId()
  const labelId = `${id}-label`
  const hintId = `${id}-hint`

  return (
    <Field>
      <FieldLabel id={labelId} htmlFor={id}>
        {label}
      </FieldLabel>
      <Select
        items={options.map((option) => ({ key: option.value, ...option }))}
        value={value}
        onValueChange={(next) => next !== null && onChange(next)}
      >
        <SelectTrigger
          id={id}
          aria-labelledby={labelId}
          aria-describedby={hint ? hintId : undefined}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectPortal>
          <SelectPositioner>
            <SelectPopup>
              <SelectList aria-labelledby={labelId} />
            </SelectPopup>
          </SelectPositioner>
        </SelectPortal>
      </Select>
      {hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
    </Field>
  )
}
