import { CheckIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import type { IPhase, PhaseKey } from '@/thesis/pages/ThesisPage/phases'
import classes from './PhaseBar.module.css'

interface IPhaseBarProps {
  phases: readonly IPhase[]
  /** Phases that cannot be opened yet. */
  upcoming: readonly IPhase[]
  /** The phase that is shown below the bar. */
  selected: PhaseKey | undefined
}

/** How far a thesis is. Every phase is a link, so it can be shared and opened again. */
const PhaseBar = ({ phases, upcoming, selected }: IPhaseBarProps) => (
  <nav aria-label='Phases' className={classes.bar}>
    <ol className={classes.phases}>
      {phases.map((phase) => (
        <li key={phase.key}>
          <Link
            to={`?phase=${phase.key}`}
            className={classes.phase}
            data-status={phase.status}
            aria-current={phase.key === selected ? 'page' : undefined}
          >
            <PhaseText phase={phase} />
          </Link>
        </li>
      ))}
      {upcoming.map((phase) => (
        <li key={phase.key}>
          <div className={classes.phase} data-status={phase.status}>
            <PhaseText phase={phase} />
          </div>
        </li>
      ))}
    </ol>
  </nav>
)

const PhaseText = ({ phase: { label, status, detail } }: { phase: IPhase }) => (
  <>
    <span className={classes.label}>
      {status === 'done' && <CheckIcon weight='bold' aria-hidden />}
      <span>
        {status !== 'open' && (
          <span className='tumaet-ui-sr-only'>
            {status === 'done' ? 'Done: ' : 'Current phase: '}
          </span>
        )}
        {label}
      </span>
    </span>{' '}
    <span className={classes.detail}>{detail}</span>
  </>
)

export default PhaseBar
