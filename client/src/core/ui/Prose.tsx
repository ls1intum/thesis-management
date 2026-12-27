import type { ReactNode } from 'react'
import { classNames } from './classNames'
import classes from './Prose.module.css'
import textClasses from './rich-text/rich-text.module.css'

/** Running text of a page, such as the privacy notice: headings, paragraphs, lists and links as plain elements. */
export const Prose = ({ children }: { children: ReactNode }) => (
  <div className={classNames(textClasses.text, classes.prose)}>{children}</div>
)
