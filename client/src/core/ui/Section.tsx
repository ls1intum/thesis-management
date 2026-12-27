import type { ReactNode } from 'react'
import { useId } from 'react'
import classes from './ui.module.css'

interface ISectionProps {
  title?: string
  /** Shown next to the title, or alone above the content. */
  actions?: ReactNode
  /** Leaves out the padding around the content, for tables and lists that reach the border. */
  flush?: boolean
  children: ReactNode
}

/** Bordered surface for one topic of a page. */
export const Section = ({ title, actions, flush = false, children }: ISectionProps) => {
  const titleId = useId()

  return (
    <section className={classes.section} aria-labelledby={title ? titleId : undefined}>
      {(title ?? actions) && (
        <div className={classes.sectionHeader}>
          {title && <h2 id={titleId}>{title}</h2>}
          {actions && <div className={classes.actions}>{actions}</div>}
        </div>
      )}
      <div className={classes.sectionContent} data-flush={flush || undefined}>
        {children}
      </div>
    </section>
  )
}
