import type { ReactNode } from 'react'
import classes from './EntryList.module.css'

interface IEntryListProps {
  label: string
  /** `Entry` elements. */
  children: ReactNode
}

/** Things that belong to the account, such as passkeys. */
export const EntryList = ({ label, children }: IEntryListProps) => (
  <ul aria-label={label} className={classes.list}>
    {children}
  </ul>
)

interface IEntryProps {
  title: string
  /** Shown next to the title. */
  tag?: ReactNode
  details: string
  action?: ReactNode
}

export const Entry = ({ title, tag, details, action }: IEntryProps) => (
  <li className={classes.entry}>
    <div className={classes.text}>
      <div className={classes.title}>
        <span>{title}</span>
        {tag}
      </div>
      <div className={classes.details}>{details}</div>
    </div>
    {action}
  </li>
)
