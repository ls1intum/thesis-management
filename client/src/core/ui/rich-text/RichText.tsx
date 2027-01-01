import { useMemo } from 'react'
import { generateHTML, generateJSON } from '@tiptap/core'
import { richTextExtensions } from './extensions'
import classes from './rich-text.module.css'

interface IRichTextProps {
  /** Written with a `RichTextField`. */
  value: string | null | undefined
}

/** Formatted text to read. */
export const RichText = ({ value }: IRichTextProps) => {
  // Users write these texts. The HTML is built anew from what the editor knows, so scripts, event handlers,
  // embedded content and unsafe link addresses are not part of it.
  const html = useMemo(
    () => value && generateHTML(generateJSON(value, richTextExtensions), richTextExtensions),
    [value],
  )

  // eslint-disable-next-line react/no-danger -- built anew above, only from what the editor knows
  return html ? <div className={classes.text} dangerouslySetInnerHTML={{ __html: html }} /> : null
}
