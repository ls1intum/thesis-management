import { CaretDownIcon } from '@phosphor-icons/react'
import type { NodeViewProps } from '@tiptap/react'
import { NodeViewWrapper } from '@tiptap/react'
import type { IMailVariableDto } from '@/core/group/requests/responses/emailtemplate'
import classes from './EmailTextEditor.module.css'
import VariableSelect from './VariableSelect'
import { variableAttributes } from './variable-html'

/** Variable in the text of an email. It can be exchanged for another one. */
const VariableComponent = ({ node, updateAttributes, extension, selected }: NodeViewProps) => {
  const variables = (extension.options.selectableVariables ?? []) as IMailVariableDto[]
  const { variable: label, group } = node.attrs as { variable: string | null; group: string | null }

  const current = variables.find((variable) => {
    const attributes = variableAttributes(variable)
    return attributes.variable === label && attributes.group === (group ?? '')
  })

  return (
    <NodeViewWrapper as='span' className={classes.variable}>
      <VariableSelect
        label={`Variable: ${label ?? 'none'}`}
        variables={variables}
        value={current?.templateVariable}
        onSelect={(variable) => updateAttributes(variableAttributes(variable))}
        className={classes.variableButton}
        data-selected={selected || undefined}
      >
        {label ?? 'Choose variable'}
        <CaretDownIcon size={12} aria-hidden />
      </VariableSelect>
    </NodeViewWrapper>
  )
}

export default VariableComponent
