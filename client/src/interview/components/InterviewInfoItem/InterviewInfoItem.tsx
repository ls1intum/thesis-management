import type { ReactNode } from 'react'
import { normalizeUrl } from '@/core/utils/format'
import classes from './InterviewInfoItem.module.css'

interface IInterviewInfoItemProps {
  icon: ReactNode
  text: string
  link?: string
  truncate?: boolean
}

/** One fact about an interview, such as its place, next to an icon. */
const InterviewInfoItem = ({ icon, text, link, truncate = false }: IInterviewInfoItemProps) => (
  <span className={classes.item} data-truncate={truncate || undefined}>
    {icon}
    {link ? (
      <a
        href={normalizeUrl(link)}
        target='_blank'
        rel='noopener noreferrer'
        className={classes.text}
      >
        {text}
      </a>
    ) : (
      <span className={classes.text}>{text}</span>
    )}
  </span>
)

export default InterviewInfoItem
