import { useCallback, useEffect, useRef, useState } from 'react'
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { IconButton } from '@/core/ui/IconButton'
import { Row } from '@/core/ui/Row'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'
import { BookableSlot } from './BookableSlot'
import { DateHeaderItem } from './DateHeaderItem'
import classes from './InterviewSlots.module.css'

interface ISlotDaysProps {
  /** Slots per day, such as `2026-12-27`. */
  days: Record<string, IInterviewSlot[]>
  disabled: boolean
}

/** Days next to each other with their slots. Whatever does not fit is reached by scrolling or with the buttons. */
export const SlotDays = ({ days, disabled }: ISlotDaysProps) => {
  const list = useRef<HTMLUListElement>(null)
  const [hasEarlier, setHasEarlier] = useState(false)
  const [hasLater, setHasLater] = useState(false)

  const updatePosition = useCallback(() => {
    if (list.current) {
      const { scrollLeft, clientWidth, scrollWidth } = list.current
      setHasEarlier(scrollLeft > 1)
      setHasLater(scrollLeft + clientWidth < scrollWidth - 1)
    }
  }, [])

  useEffect(() => {
    updatePosition()
    const observer = new ResizeObserver(updatePosition)
    if (list.current) observer.observe(list.current)
    return () => observer.disconnect()
  }, [days, updatePosition])

  const scroll = (direction: -1 | 1) =>
    list.current?.scrollBy({ left: direction * list.current.clientWidth * 0.9 })

  return (
    <>
      <ul ref={list} className={classes.days} onScroll={updatePosition}>
        {Object.entries(days)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([date, slots]) => (
            <li key={date} className={classes.day}>
              <div className={classes.date}>
                <DateHeaderItem date={date} />
              </div>
              <ul className={classes.slots}>
                {slots.map((slot) => (
                  <li key={slot.slotId}>
                    <BookableSlot slot={slot} disabled={disabled} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
      </ul>
      {(hasEarlier || hasLater) && (
        <Row>
          {/* Not `disabled`, so that the focus is not lost at the end */}
          <IconButton
            label='Show earlier slots'
            icon={<CaretLeftIcon />}
            aria-disabled={!hasEarlier}
            onClick={() => scroll(-1)}
          />
          <IconButton
            label='Show later slots'
            icon={<CaretRightIcon />}
            aria-disabled={!hasLater}
            onClick={() => scroll(1)}
          />
        </Row>
      )}
    </>
  )
}
