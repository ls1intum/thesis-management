import type { IMailVariableDto } from '@/core/group/requests/responses/emailtemplate'

/** What the editor stores for a variable. */
export const variableAttributes = ({ label, group }: IMailVariableDto) => ({
  variable: label,
  group: group ?? '',
})

/** Has to be the same text that the editor writes for these attributes, because it is searched and replaced. */
export const variableToHtml = (variable: IMailVariableDto): string => {
  const attributes = variableAttributes(variable)
  return `<react-component variable="${attributes.variable}" group="${attributes.group}"></react-component>`
}
