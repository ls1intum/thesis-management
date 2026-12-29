import { useMemo } from 'react'
import DOMPurify from 'dompurify'
import type { IMailVariableDto } from '@/core/group/requests/responses/emailtemplate'
import { classNames } from '@/core/ui/classNames'
import richTextClasses from '@/core/ui/rich-text/rich-text.module.css'
import classes from './EmailTemplateSettings.module.css'
import { fillInExamples } from './EmailTextEditor/template'

interface IEmailPreviewProps {
  /** HTML of the template. */
  bodyHtml: string
  variables: IMailVariableDto[]
}

const toSafeHtml = (html: string) => {
  const template = document.createElement('template')
  template.innerHTML = DOMPurify.sanitize(html)
  // A link that opens in the same tab would lose what was written
  for (const link of template.content.querySelectorAll('a')) {
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
  }
  return template.innerHTML
}

/** Email as it arrives, with example data. */
export const EmailPreview = ({ bodyHtml, variables }: IEmailPreviewProps) => {
  const html = useMemo(() => toSafeHtml(fillInExamples(bodyHtml, variables)), [bodyHtml, variables])

  return (
    <div
      className={classNames(richTextClasses.text, classes.preview)}
      // eslint-disable-next-line react/no-danger -- content is sanitized via DOMPurify above
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
