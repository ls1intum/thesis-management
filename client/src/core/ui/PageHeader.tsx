import type { ReactNode } from 'react'
import classes from './ui.module.css'

interface IPageHeaderProps {
  title: string
  /** Picture before the title. */
  image?: ReactNode
  /** Details below the title, such as a state or a date. */
  meta?: ReactNode
  actions?: ReactNode
}

/** Title and main actions of a page. It renders the only level-1 heading of the page. */
export const PageHeader = ({ title, image, meta, actions }: IPageHeaderProps) => (
  <div className={classes.pageHeader}>
    {image}
    <div className={classes.pageTitle}>
      <h1>{title}</h1>
      {meta && <div className={classes.pageMeta}>{meta}</div>}
    </div>
    {actions && <div className={classes.actions}>{actions}</div>}
  </div>
)
