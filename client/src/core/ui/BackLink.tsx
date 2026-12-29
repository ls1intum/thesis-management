import type { ReactNode } from 'react'
import { CaretLeftIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import classes from './BackLink.module.css'

type BackLinkProps = { children: ReactNode } & (
  | { to: string; onClick?: never }
  /** For a view that has no address of its own. */
  | { to?: never; onClick: () => void }
)

/** Leads to the page above this one. It is placed above the title and names that page. */
export const BackLink = ({ to, onClick, children }: BackLinkProps) => {
  const content = (
    <>
      <CaretLeftIcon aria-hidden />
      {children}
    </>
  )

  return to === undefined ? (
    <button type='button' onClick={onClick} className={classes.back}>
      {content}
    </button>
  ) : (
    <Link to={to} className={classes.back}>
      {content}
    </Link>
  )
}
