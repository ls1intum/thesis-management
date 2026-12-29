import type { ReactNode } from 'react'
import { useId } from 'react'
import classes from './CardList.module.css'

export type CardLayout = 'list' | 'grid'

interface ICardListProps {
  label: string
  /** One card per row, or several where there is enough space. */
  layout?: CardLayout
  /** The cards still show the previous result. */
  busy?: boolean
  /** `ListCard`s */
  children: ReactNode
}

/** List whose entries are cards, for things people compare by reading rather than by columns. */
export const CardList = ({ label, layout = 'list', busy, children }: ICardListProps) => (
  <ul aria-label={label} aria-busy={busy} data-layout={layout} className={classes.list}>
    {children}
  </ul>
)

interface ICardDetailProps {
  icon: ReactNode
  children: ReactNode
}

/** Line of the details of a `ListCard`, for cards that state several facts. */
export const CardDetail = ({ icon, children }: ICardDetailProps) => (
  <div className={classes.detail}>
    <span aria-hidden className={classes.detailIcon}>
      {icon}
    </span>
    <span>{children}</span>
  </div>
)

interface IListCardProps {
  /** Link or button that opens the entry. A click anywhere on the card triggers it. */
  title: ReactNode
  details?: ReactNode
  actions?: ReactNode
  children?: ReactNode
}

export const ListCard = ({ title, details, actions, children }: IListCardProps) => {
  const titleId = useId()

  return (
    <li aria-labelledby={titleId} className={classes.card}>
      <h2 id={titleId} className={classes.title}>
        {title}
      </h2>
      {details && <div className={classes.details}>{details}</div>}
      <div className={classes.footer}>
        <div className={classes.content}>{children}</div>
        {actions && <div className={classes.actions}>{actions}</div>}
      </div>
    </li>
  )
}
