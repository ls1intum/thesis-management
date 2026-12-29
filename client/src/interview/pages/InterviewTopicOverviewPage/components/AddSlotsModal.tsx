import type { FormEvent } from 'react'
import { useState } from 'react'
import { Button, EmptyState } from '@tumaet/ui-react'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { MonthCalendar } from '@/core/ui/MonthCalendar'
import { NumberField } from '@/core/ui/NumberField'
import { Segments } from '@/core/ui/Segments'
import { formatDate, pluralize } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import { useInterviewProcessContext } from '@/interview/providers/InterviewProcessProvider/hooks'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'
import classes from './AddSlotsModal.module.css'
import segments from './Segments.module.css'
import { SlotDayEditor } from './SlotDayEditor'
import type { ISlotLength, ISlotRange } from './slotRanges'
import { buildSlotRanges, changeTimes, findOverlaps, isBlocking } from './slotRanges'

interface IAddSlotsModalProps {
  slotModalOpen: boolean
  setSlotModalOpen: (open: boolean) => void
  /** Slots per day, such as `2026-12-27`. */
  interviewSlotItems?: Record<string, IInterviewSlot[]>
}

const CUSTOM = 'custom'
const MAX_DURATION = 240

const DURATIONS = [
  ...['30', '45', '60', '90'].map((value) => ({ value, label: `${value} min` })),
  { value: CUSTOM, label: 'Custom' },
]

const PAUSES = [
  { value: '0', label: 'None' },
  ...['5', '10', '15', '20', '30'].map((value) => ({ value, label: `${value} min` })),
]

/** Edits all slots of the interview process. Nothing changes before they are saved. */
const AddSlotsModal = (props: IAddSlotsModalProps) => {
  const { slotModalOpen, setSlotModalOpen, interviewSlotItems = {} } = props

  return (
    <Modal
      title='Add or edit slots'
      size='large'
      opened={slotModalOpen}
      onClose={() => setSlotModalOpen(false)}
      closeOnOutsideClick={false}
    >
      <SlotsForm savedSlots={interviewSlotItems} onClose={() => setSlotModalOpen(false)} />
    </Modal>
  )
}

interface ISlotsFormProps {
  savedSlots: Record<string, IInterviewSlot[]>
  onClose: () => void
}

const SlotsForm = ({ savedSlots, onClose }: ISlotsFormProps) => {
  const { processId, fetchInterviewSlots } = useInterviewProcessContext()

  // Days in the past are kept as well: the server deletes free slots that are not sent
  const [savedDays] = useState<Record<string, ISlotRange[]>>(() =>
    Object.fromEntries(
      Object.entries(savedSlots).map(([day, slots]) => [day, buildSlotRanges(slots)]),
    ),
  )
  const [days, setDays] = useState(savedDays)
  const hasChanges = JSON.stringify(days) !== JSON.stringify(savedDays)
  const today = formatDate(new Date())
  const [openDays, setOpenDays] = useState(() => Object.keys(savedSlots).filter((d) => d >= today))

  const [durationChoice, setDurationChoice] = useState('30')
  const [customDuration, setCustomDuration] = useState<number | null>(null)
  const [pause, setPause] = useState('0')
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)

  const lengthOf = (choice: string, custom: number | null, minutes: string): ISlotLength => {
    const duration = choice === CUSTOM ? (custom ?? 0) : Number(choice)
    return { duration: duration <= MAX_DURATION ? duration : 0, pause: Number(minutes) }
  }
  const length = lengthOf(durationChoice, customDuration, pause)

  /** Ranges in which no slot had enough time get another chance. The others stay as they are. */
  const applyLength = (next: ISlotLength) =>
    setDays((prev) =>
      Object.fromEntries(
        Object.entries(prev).map(([day, ranges]) => [
          day,
          ranges.map((range) => (range.slots.length === 0 ? changeTimes(range, {}, next) : range)),
        ]),
      ),
    )

  const slots = Object.values(days).flatMap((ranges) => ranges.flatMap((range) => range.slots))
  const overlaps = findOverlaps(slots)
  const incompleteDays = Object.keys(days).filter((day) =>
    days[day].some((range) => range.slots.length === 0),
  )

  const problem = isBlocking(overlaps)
    ? 'Some slots overlap. Change their times before you save.'
    : showErrors && incompleteDays.length > 0
      ? `Complete or remove the slots without a valid time on ${incompleteDays.join(', ')}.`
      : undefined

  const toggleDay = (date: Date) => {
    const day = formatDate(date)
    if (day in days) {
      setDays(({ [day]: _removed, ...others }) => others)
    } else {
      setDays((prev) => ({ ...prev, [day]: [] }))
      setOpenDays((prev) => [...prev, day])
    }
  }

  const describeDay = (date: Date) => {
    const day = formatDate(date)
    const ranges = days[day]
    const isBooked = ranges?.some(({ type }) => type === 'scheduled') ?? false
    const count = ranges?.flatMap((range) => range.slots).length ?? 0

    return {
      selected: Boolean(ranges),
      disabled: day < today || isBooked,
      description: isBooked
        ? 'has booked slots and cannot be removed'
        : count > 0
          ? `${count} ${pluralize('slot', count)}`
          : undefined,
    }
  }

  const save = (event: FormEvent) => {
    event.preventDefault()
    setShowErrors(true)
    if (isBlocking(overlaps) || incompleteDays.length > 0) {
      setOpenDays((prev) => [...prev, ...incompleteDays])
      return
    }

    setSaving(true)
    doRequest<IInterviewSlot[]>(
      `/v2/interview-process/interview-slots`,
      {
        method: 'POST',
        requiresAuth: true,
        data: { interviewProcessId: processId, interviewSlots: slots },
      },
      (res) => {
        setSaving(false)
        if (res.ok) {
          onClose()
          showSimpleSuccess('Interview slots saved')
          fetchInterviewSlots()
        } else {
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }

  return (
    <ModalBody
      unsaved={hasChanges}
      submitting={saving}
      onSubmit={save}
      actions={
        <>
          {problem && (
            <p role='alert' className={classes.problem}>
              {problem}
            </p>
          )}
          <Button type='submit' loading={saving}>
            Save slots
          </Button>
        </>
      }
    >
      <div className={classes.lengths}>
        <LabeledItem
          label='Interview length'
          value={
            <Segments
              label='Interview length'
              className={segments.wrap}
              options={DURATIONS}
              value={durationChoice}
              onChange={(choice) => {
                const custom = choice === CUSTOM ? length.duration || null : customDuration
                setDurationChoice(choice)
                setCustomDuration(custom)
                applyLength(lengthOf(choice, custom, pause))
              }}
            />
          }
        />
        {durationChoice === CUSTOM && (
          <div className={classes.custom}>
            <NumberField
              label='Minutes'
              min={1}
              max={MAX_DURATION}
              value={customDuration}
              onChange={(custom) => {
                setCustomDuration(custom)
                applyLength(lengthOf(durationChoice, custom, pause))
              }}
              error={length.duration < 1 ? `Enter 1 to ${MAX_DURATION} minutes.` : undefined}
            />
          </div>
        )}
        <LabeledItem
          label='Break between interviews'
          value={
            <Segments
              label='Break between interviews'
              className={segments.wrap}
              options={PAUSES}
              value={pause}
              onChange={(minutes) => {
                setPause(minutes)
                applyLength(lengthOf(durationChoice, customDuration, minutes))
              }}
            />
          }
        />
      </div>
      <p className={classes.hint}>
        Length and break apply to slots that you add, or whose times you change, from now on.
      </p>
      <div className={classes.editor}>
        <div className={classes.column}>
          <h3>Days</h3>
          <MonthCalendar label='Days with interviews' dayProps={describeDay} onSelect={toggleDay} />
          <p className={classes.hint}>
            Choose the days on which interviews take place. Choosing a day again removes it with its
            slots. Days with booked slots cannot be removed.
          </p>
        </div>
        <div className={classes.column}>
          <h3>Slots</h3>
          {Object.keys(days).length === 0 && (
            <EmptyState
              variant='plain'
              headingLevel={4}
              title='No day chosen'
              description='Choose one or more days in the calendar.'
            />
          )}
          {Object.keys(days)
            .sort()
            .map((day) => (
              <SlotDayEditor
                key={day}
                day={day}
                ranges={days[day]}
                onChange={(ranges) => setDays((prev) => ({ ...prev, [day]: ranges }))}
                length={length}
                overlaps={overlaps}
                showErrors={showErrors}
                open={openDays.includes(day)}
                onOpenChange={(open) =>
                  setOpenDays((prev) =>
                    open ? [...prev, day] : prev.filter((other) => other !== day),
                  )
                }
              />
            ))}
        </div>
      </div>
    </ModalBody>
  )
}

export default AddSlotsModal
