import { useId } from 'react'
import { Button, Tag } from '@tumaet/ui-react'
import DeleteButton from '@/core/components/DeleteButton/DeleteButton'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { DateField } from '@/core/ui/DateField'
import { Person } from '@/core/ui/Person'
import { Row } from '@/core/ui/Row'
import { Segments } from '@/core/ui/Segments'
import { TextField } from '@/core/ui/TextField'
import uiClasses from '@/core/ui/ui.module.css'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'
import classes from './AddSlotsModal.module.css'
import SlotItem from './SlotItem'
import type { ISlotLength, ISlotRange } from './slotRanges'
import { changePlace, changeTimes } from './slotRanges'

interface ISlotRangeEditorProps {
  date: Date
  range: ISlotRange
  onChange: (range: ISlotRange) => void
  onRemove: () => void
  /** Missing if there is nothing else on this day. */
  onUsePlaceForDay?: () => void
  length: ISlotLength
  overlaps: ReadonlySet<IInterviewSlot>
  showErrors: boolean
}

const KINDS = {
  single: { label: 'Single slot', severity: 'success' },
  range: { label: 'Range of slots', severity: 'info' },
  scheduled: { label: 'Booked slot', severity: 'secondary' },
} as const

const PLACES = [
  { value: 'Onsite', label: 'On site' },
  { value: 'Online', label: 'Online' },
] as const

/** The time on the given day. The field for times uses today if it was empty. */
const onDay = (date: Date, time: Date | null) => {
  if (!time) {
    return null
  }
  const result = new Date(date)
  result.setHours(time.getHours(), time.getMinutes(), 0, 0)
  return result
}

const getEndError = ({ start, end, slots }: ISlotRange, duration: number, showErrors: boolean) => {
  if (!end) {
    return showErrors ? 'Enter an end time.' : undefined
  }
  if (!start || slots.length > 0) {
    return undefined
  }
  if (end <= start) {
    return 'Choose a time after the start.'
  }
  return duration < 1
    ? 'Enter the interview length first.'
    : `There is not enough time for a slot of ${duration} minutes.`
}

/** Times and place of a single slot, of a range that is divided into slots, or of a booked slot. */
export const SlotRangeEditor = (props: ISlotRangeEditorProps) => {
  const { date, range, onChange, onRemove, onUsePlaceForDay, length, overlaps, showErrors } = props

  const titleId = useId()
  const { type, slots } = range
  const isBooked = type === 'scheduled'

  return (
    <div role='group' aria-labelledby={titleId} className={classes.range}>
      <Row spread>
        <Tag id={titleId} size='sm' severity={KINDS[type].severity}>
          {KINDS[type].label}
        </Tag>
        <DeleteButton
          label={type === 'range' ? 'Remove range' : 'Remove slot'}
          onClick={onRemove}
          blockedBy={isBooked ? 'Cancel the interview before you remove its slot' : undefined}
        />
      </Row>
      <div className={uiClasses.fields}>
        {!isBooked && (
          <DateField
            kind='time'
            label='Start time'
            required
            value={range.start}
            onChange={(time) => onChange(changeTimes(range, { start: onDay(date, time) }, length))}
            error={showErrors && !range.start ? 'Enter a start time.' : undefined}
          />
        )}
        {type === 'range' && (
          <DateField
            kind='time'
            label='End time'
            required
            value={range.end}
            onChange={(time) => onChange(changeTimes(range, { end: onDay(date, time) }, length))}
            error={getEndError(range, length.duration, showErrors)}
          />
        )}
        <LabeledItem
          label='Place'
          value={
            <Segments
              label='Place'
              options={PLACES}
              value={range.locationType}
              onChange={(locationType) => onChange(changePlace(range, { locationType }))}
            />
          }
        />
        <TextField
          label={range.locationType === 'Online' ? 'Meeting URL' : 'Location'}
          value={range.location}
          onChange={(location) => onChange(changePlace(range, { location }))}
        />
      </div>
      {onUsePlaceForDay && range.location !== '' && (
        <Row>
          <Button size='small' variant='text' severity='secondary' onClick={onUsePlaceForDay}>
            Use this place for the whole day
          </Button>
        </Row>
      )}
      {isBooked && (
        <p className={classes.hint}>
          To change the time or to remove the slot, cancel the interview first. The interviewee gets
          no email when you change the place.
        </p>
      )}
      {slots.length > 0 && (
        <ul className={classes.slots}>
          {slots.map((slot) => (
            <li key={slot.startDate.getTime()}>
              <SlotItem slot={slot} warning={overlaps.has(slot) ? 'Overlapping slot' : undefined}>
                {slot.bookedBy && <Person user={slot.bookedBy.user} />}
              </SlotItem>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
