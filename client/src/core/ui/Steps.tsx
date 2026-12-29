import { CheckIcon } from '@phosphor-icons/react'
import classes from './Steps.module.css'

interface IStepsProps {
  steps: string[]
  /** Index of the current step. All steps are done if it is behind the last one. */
  current: number
  /** Goes back to an earlier step. */
  onSelect?: (index: number) => void
}

/** Where somebody is in a form with several pages. */
export const Steps = ({ steps, current, onSelect }: IStepsProps) => (
  <nav aria-label='Steps' className={classes.steps}>
    <ol>
      {steps.map((title, index) => {
        const isDone = index < current
        const content = (
          <>
            <span className={classes.marker}>
              {isDone ? <CheckIcon weight='bold' aria-label='Done:' /> : index + 1}
            </span>
            <span className={classes.title}>{title}</span>
          </>
        )
        return (
          <li
            key={title}
            aria-current={index === current ? 'step' : undefined}
            data-done={isDone || undefined}
          >
            {isDone && onSelect ? (
              <button type='button' onClick={() => onSelect(index)}>
                {content}
              </button>
            ) : (
              <span>{content}</span>
            )}
          </li>
        )
      })}
    </ol>
  </nav>
)
