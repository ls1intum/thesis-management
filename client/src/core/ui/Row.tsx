import type { ReactNode } from 'react'
import { classNames } from './classNames'
import type { Gap } from './Stack'
import classes from './ui.module.css'

interface IRowProps {
  gap?: Gap
  /** Continues on the next line when the space is used up. */
  wrap?: boolean
  align?: 'start' | 'center'
  /** Moves the first child to the start and the last one to the end. */
  spread?: boolean
  children: ReactNode
  className?: string
}

/** Puts its children next to each other. */
export const Row = ({
  gap = 'sm',
  wrap = false,
  align = 'center',
  spread = false,
  children,
  className,
}: IRowProps) => (
  <div
    className={classNames(classes.row, className)}
    data-gap={gap}
    data-wrap={wrap || undefined}
    data-align={align}
    data-spread={spread || undefined}
  >
    {children}
  </div>
)
