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

/** Email as it arrives, with example data. */
export const EmailPreview = ({ bodyHtml, variables }: IEmailPreviewProps) => {
  const html = useMemo(
    // Links open in a new tab, otherwise a click would lose what was written
    () => DOMPurify.sanitize(fillInExamples(bodyHtml, variables), { ADD_ATTR: ['target'] }),
    [bodyHtml, variables],
  )

  return (
    <div
      className={classNames(richTextClasses.text, classes.preview)}
      // eslint-disable-next-line react/no-danger -- content is sanitized via DOMPurify above
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
