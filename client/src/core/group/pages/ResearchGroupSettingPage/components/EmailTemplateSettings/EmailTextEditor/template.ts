import TextAlign from '@tiptap/extension-text-align'
import { FontSize, TextStyle } from '@tiptap/extension-text-style'
import StarterKit from '@tiptap/starter-kit'
import type { IMailVariableDto } from '@/core/group/requests/responses/emailtemplate'
import VariableNode from './Extension'
import {
  ThymeleafLink,
  editLinkShortcut,
  inlineEmptyThymeleafText,
  thymeleafExtensions,
} from './thymeleaf'
import { variableToHtml } from './variable-html'

/** The editor's extensions; exported so tests round-trip templates through the same schema. */
export const createEmailEditorExtensions = (
  templateVariables: IMailVariableDto[],
  onEditLink: () => void = () => undefined,
) => [
  // No empty paragraph at the end: it would change every template that ends with something else, such
  // as a list, as soon as somebody clicks into the text
  StarterKit.configure({ link: false, trailingNode: false }),
  ThymeleafLink,
  ...thymeleafExtensions,
  TextAlign.configure({ types: ['heading', 'paragraph', 'div'] }),
  VariableNode.configure({ selectableVariables: templateVariables }),
  TextStyle,
  FontSize,
  editLinkShortcut(onEditLink),
]

/** Turns the text of the editor into the template that is saved. */
export const convertHtmlToTemplateVariables = (
  html: string,
  templateVariables: IMailVariableDto[],
): string => {
  for (const variable of templateVariables) {
    html = html.replaceAll(variableToHtml(variable), variable.templateVariable)
  }
  return html
}

/** Turns a saved template into the text of the editor. */
export const convertTemplateVariablesToHtml = (
  text: string,
  templateVariables: IMailVariableDto[],
): string => {
  const replaceVariables = (html: string) => {
    for (const variable of templateVariables) {
      html = html.replaceAll(variable.templateVariable, variableToHtml(variable))
    }
    return html
  }

  // Listed variables first (some are elements such as <span th:utext=…>), then give empty
  // Thymeleaf elements their inlined text, which may itself be a listed variable.
  return replaceVariables(inlineEmptyThymeleafText(replaceVariables(text)))
}

/** Turns a saved template into an email with example data. */
export const fillInExamples = (text: string, templateVariables: IMailVariableDto[]): string => {
  let html = convertTemplateVariablesToHtml(text, templateVariables)
  for (const variable of templateVariables) {
    html = html.replaceAll(variableToHtml(variable), () => variable.example ?? '')
  }
  return html
}
