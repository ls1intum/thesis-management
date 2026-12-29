import type { ReactNode } from 'react'
import classes from './PresentationList.module.css'

interface IPresentationListProps {
  label: string
  /** `PresentationItem`s */
  children: ReactNode
}

/** Presentations below each other, for a `Section` with `flush`. */
export const PresentationList = ({ label, children }: IPresentationListProps) => (
  <ul aria-label={label} className={classes.list}>
    {children}
  </ul>
)
