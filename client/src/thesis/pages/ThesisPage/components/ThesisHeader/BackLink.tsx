import type { ReactNode } from 'react'
import { CaretLeftIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import classes from './ThesisHeader.module.css'

/** Leads to the page above this one. */
const BackLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className={classes.back}>
    <CaretLeftIcon aria-hidden />
    {children}
  </Link>
)

export default BackLink
