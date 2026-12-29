import type { ComponentProps } from 'react'
import {
  Combobox,
  ComboboxInput,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxTrigger,
} from '@tumaet/ui-react'
import type { IMailVariableDto } from '@/core/group/requests/responses/emailtemplate'
import uiClasses from '@/core/ui/ui.module.css'
import classes from './EmailTextEditor.module.css'

interface IVariableSelectProps extends Omit<
  ComponentProps<typeof ComboboxTrigger>,
  'aria-label' | 'onSelect'
> {
  label: string
  variables: IMailVariableDto[]
  /** `templateVariable` of the current one. */
  value?: string
  onSelect: (variable: IMailVariableDto) => void
  /** Element that gets the focus when the list closes. Default: the button. */
  finalFocus?: ComponentProps<typeof ComboboxPopup>['finalFocus']
}

/** Button that opens a list of the variables with a search field. */
const VariableSelect = (props: IVariableSelectProps) => {
  const { label, variables, value, onSelect, finalFocus, ...trigger } = props

  return (
    <Combobox
      items={variables.map((variable) => ({
        key: variable.templateVariable,
        value: variable.templateVariable,
        label: variable.label,
      }))}
      value={value ?? null}
      onValueChange={(next, details) => {
        // Typing while the button has the focus would choose a variable as well, without showing the list
        if (details.reason !== 'item-press') {
          details.cancel()
          return
        }
        const variable = variables.find(({ templateVariable }) => templateVariable === next)
        if (variable) {
          onSelect(variable)
        }
      }}
      renderItem={(item) => {
        const group = variables.find((variable) => variable.templateVariable === item.value)?.group
        return (
          <>
            {item.label}
            {group && <span className={uiClasses.optionDescription}>{group}</span>}
          </>
        )
      }}
    >
      <ComboboxTrigger {...trigger} aria-label={label} />
      <ComboboxPortal>
        <ComboboxPositioner align='start'>
          <ComboboxPopup
            aria-label={label}
            className={classes.variableList}
            finalFocus={finalFocus}
          >
            <div className={classes.variableSearch}>
              <ComboboxInput placeholder='Search variables' aria-label='Search variables' />
            </div>
            <ComboboxList aria-label='Variables' emptyMessage='No variable found' />
          </ComboboxPopup>
        </ComboboxPositioner>
      </ComboboxPortal>
    </Combobox>
  )
}

export default VariableSelect
