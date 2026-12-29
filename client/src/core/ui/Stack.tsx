import type { ReactNode } from 'react'
import { classNames } from './classNames'
import classes from './ui.module.css'

/** 4, 8, 16 and 24 px. */
export type Gap = 'xs' | 'sm' | 'md' | 'lg'

interface IStackProps {
  gap?: Gap
  children: ReactNode
  className?: string
}

/** Puts its children below each other. */
export const Stack = ({ gap = 'md', children, className }: IStackProps) => (
  <div className={classNames(classes.stack, className)} data-gap={gap}>
    {children}
  </div>
)
