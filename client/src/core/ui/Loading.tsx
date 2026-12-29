import type { ReactNode } from 'react'
import { ProgressSpinner } from '@tumaet/ui-react'
import classes from './ui.module.css'

/** Takes the place of a list or section that is still loading. The text says what it is. */
export const Loading = ({ children }: { children: ReactNode }) => (
  <div role='status' className={classes.loading}>
    <ProgressSpinner aria-hidden />
    {children}
  </div>
)
