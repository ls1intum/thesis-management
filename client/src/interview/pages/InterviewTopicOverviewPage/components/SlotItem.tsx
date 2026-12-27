import type { ReactNode } from 'react'
import { Tag } from '@tumaet/ui-react'
import { formatDate, formatTime, normalizeUrl } from '@/core/utils/format'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'
import classes from './SlotItem.module.css'

interface ISlotItemProps {
  slot: IInterviewSlot
  withTimeSpan?: boolean
  withDate?: boolean
  withLocation?: boolean
  isPast?: boolean
  /** What is wrong with the slot. */
  warning?: string
  /** Turns the slot into a button. */
  onClick?: () => void
  /** Chosen, if the slot is a button. */
  selected?: boolean
  disabled?: boolean
  /** Shown below the time, such as who booked the slot. */
  children?: ReactNode
}

export const formatSlotTime = ({ startDate, endDate }: IInterviewSlot) =>
  `${formatTime(startDate)} - ${formatTime(endDate)}`

const SlotItem = (props: ISlotItemProps) => {
  const { slot, withTimeSpan, withDate, withLocation, isPast = false, warning } = props
  const { onClick, selected = false, disabled, children } = props

  const content = (
    <>
      <span className={classes.head}>
        <span className={classes.time}>{formatSlotTime(slot)}</span>
        {warning && (
          <Tag size='sm' severity='warn'>
            {warning}
          </Tag>
        )}
      </span>
      {withDate && <span className={classes.detail}>{formatDate(slot.startDate)}</span>}
      {withTimeSpan && (
        <span className={classes.detail}>
          {`${Math.round((slot.endDate.getTime() - slot.startDate.getTime()) / 60_000)} min`}
        </span>
      )}
      {withLocation && slot.location && <span className={classes.detail}>{slot.location}</span>}
      {withLocation && slot.streamUrl && (
        <span className={classes.detail}>
          <a href={normalizeUrl(slot.streamUrl)} target='_blank' rel='noopener noreferrer'>
            Online meeting
          </a>
        </span>
      )}
      {children}
    </>
  )

  return onClick ? (
    <button
      type='button'
      className={classes.slot}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
    >
      {content}
    </button>
  ) : (
    <div className={classes.slot} data-past={isPast || undefined}>
      {content}
    </div>
  )
}

export default SlotItem
