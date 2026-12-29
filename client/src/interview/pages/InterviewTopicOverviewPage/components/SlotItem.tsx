import type { ReactNode } from 'react'
import { Tag } from '@tumaet/ui-react'
import { formatDate, formatTime, normalizeUrl } from '@/core/utils/format'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'
import classes from './SlotItem.module.css'

interface ISlotItemProps {
  slot: IInterviewSlot
  withDate?: boolean
  withLocation?: boolean
  isPast?: boolean
  /** What is wrong with the slot. */
  warning?: string
  /** Shown below the time, such as who booked the slot. */
  children?: ReactNode
}

export const formatSlotTime = ({ startDate, endDate }: IInterviewSlot) =>
  `${formatTime(startDate)} - ${formatTime(endDate)}`

const SlotItem = (props: ISlotItemProps) => {
  const { slot, withDate, withLocation, isPast = false, warning, children } = props

  return (
    <div className={classes.slot} data-past={isPast || undefined}>
      <span className={classes.head}>
        <span className={classes.time}>{formatSlotTime(slot)}</span>
        {warning && (
          <Tag size='sm' severity='warn'>
            {warning}
          </Tag>
        )}
      </span>
      {withDate && <span className={classes.detail}>{formatDate(slot.startDate)}</span>}
      {withLocation && slot.location && <span className={classes.detail}>{slot.location}</span>}
      {withLocation && slot.streamUrl && (
        <span className={classes.detail}>
          <a href={normalizeUrl(slot.streamUrl)} target='_blank' rel='noopener noreferrer'>
            Online meeting
          </a>
        </span>
      )}
      {children}
    </div>
  )
}

export default SlotItem
