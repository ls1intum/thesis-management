import { PlusIcon } from '@phosphor-icons/react'
import { Button } from '@tumaet/ui-react'
import { Disclosure } from '@/core/ui/Disclosure'
import { Row } from '@/core/ui/Row'
import { formatWeekday } from '@/core/utils/date'
import { pluralize } from '@/core/utils/format'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'
import classes from './AddSlotsModal.module.css'
import { parseDay } from './day'
import { SlotRangeEditor } from './SlotRangeEditor'
import type { ISlotLength, ISlotRange } from './slotRanges'
import { changePlace, createRange } from './slotRanges'

interface ISlotDayEditorProps {
  /** Such as `2026-12-27`. */
  day: string
  ranges: ISlotRange[]
  onChange: (ranges: ISlotRange[]) => void
  length: ISlotLength
  overlaps: ReadonlySet<IInterviewSlot>
  showErrors: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Slots of one day, one by one or as ranges. */
export const SlotDayEditor = (props: ISlotDayEditorProps) => {
  const { day, ranges, onChange, length, overlaps, showErrors, open, onOpenChange } = props

  const date = parseDay(day)
  const slots = ranges.flatMap((range) => range.slots)
  const booked = slots.filter((slot) => slot.bookedBy).length

  return (
    <Disclosure
      title={`${formatWeekday(date)}, ${day}`}
      meta={`${slots.length} ${pluralize('slot', slots.length)}${booked > 0 ? `, ${booked} booked` : ''}`}
      open={open}
      onOpenChange={onOpenChange}
    >
      {ranges.length === 0 && (
        <p className={classes.hint}>
          There are no slots yet. Add a single slot, or a range that is divided into slots.
        </p>
      )}
      {ranges.map((range) => (
        <SlotRangeEditor
          key={range.id}
          date={date}
          range={range}
          onChange={(changed) =>
            onChange(ranges.map((other) => (other.id === range.id ? changed : other)))
          }
          onRemove={() => onChange(ranges.filter((other) => other.id !== range.id))}
          onUsePlaceForDay={
            ranges.length > 1
              ? () => onChange(ranges.map((other) => changePlace(other, range)))
              : undefined
          }
          length={length}
          overlaps={overlaps}
          showErrors={showErrors}
        />
      ))}
      <Row wrap>
        <Button
          size='small'
          variant='outlined'
          severity='secondary'
          icon={<PlusIcon />}
          onClick={() => onChange([...ranges, createRange('range')])}
        >
          Add range
        </Button>
        <Button
          size='small'
          variant='outlined'
          severity='secondary'
          icon={<PlusIcon />}
          onClick={() => onChange([...ranges, createRange('single')])}
        >
          Add slot
        </Button>
      </Row>
    </Disclosure>
  )
}
