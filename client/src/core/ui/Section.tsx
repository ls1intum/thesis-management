import type { ReactNode } from 'react'
import { useId } from 'react'
import classes from './ui.module.css'

interface ISectionProps {
  title?: string
  /** Small text below the title, such as who can see the content. */
  description?: string
  /** Shown next to the title, or alone above the content. */
  actions?: ReactNode
  /** Leaves out the padding around the content, for tables and lists that reach the border. */
  flush?: boolean
  /** Takes the height that is left in the surrounding `Stack`, also for the content. */
  fill?: boolean
  children: ReactNode
}

/** Bordered surface for one topic of a page. */
export const Section = ({
  title,
  description,
  actions,
  flush = false,
  fill = false,
  children,
}: ISectionProps) => {
  const titleId = useId()

  return (
    <section
      className={classes.section}
      data-fill={fill || undefined}
      aria-labelledby={title ? titleId : undefined}
    >
      {(title ?? actions) && (
        <div className={classes.sectionHeader}>
          {title && (
            <div>
              <h2 id={titleId}>{title}</h2>
              {description && <p>{description}</p>}
            </div>
          )}
          {actions && <div className={classes.actions}>{actions}</div>}
        </div>
      )}
      <div className={classes.sectionContent} data-flush={flush || undefined}>
        {children}
      </div>
    </section>
  )
}
