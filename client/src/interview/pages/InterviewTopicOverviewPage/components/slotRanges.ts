import { addMinutes } from '@/core/utils/date'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'

/** Slots of one day that are edited together. The server only knows the slots. */
export interface ISlotRange {
  id: string
  /** `scheduled` is one booked slot. */
  type: 'single' | 'range' | 'scheduled'
  start: Date | null
  end: Date | null
  locationType: 'Onsite' | 'Online'
  /** Room or, if the interview is online, meeting URL. */
  location: string
  slots: IInterviewSlot[]
}

/** Minutes of a slot and between two slots of a range. */
export interface ISlotLength {
  duration: number
  pause: number
}

let lastId = 0
const nextId = () => String((lastId += 1))

export const createRange = (type: 'single' | 'range'): ISlotRange => ({
  id: nextId(),
  type,
  start: null,
  end: null,
  locationType: 'Onsite',
  location: '',
  slots: [],
})

const placeOf = ({ locationType, location }: ISlotRange) => ({
  location: locationType === 'Onsite' ? location : undefined,
  streamUrl: locationType === 'Online' ? location : undefined,
})

const createSlots = (range: ISlotRange, { duration, pause }: ISlotLength): IInterviewSlot[] => {
  const { type, start, end } = range
  if (!start || !end || duration < 1) {
    return []
  }

  const slots: IInterviewSlot[] = []
  let from = start
  while (addMinutes(from, duration) <= end) {
    const to = addMinutes(from, duration)
    slots.push({ slotId: '', startDate: from, endDate: to, bookedBy: null, ...placeOf(range) })
    from = addMinutes(to, pause)
    if (type === 'single') break
  }
  return slots
}

/** Creates the slots of the range anew. The end of a single slot follows from its start. */
export const changeTimes = (
  range: ISlotRange,
  times: Partial<Pick<ISlotRange, 'start' | 'end'>>,
  length: ISlotLength,
): ISlotRange => {
  const next = { ...range, ...times }
  if (next.type === 'single') {
    next.end = next.start && addMinutes(next.start, length.duration)
  }
  return { ...next, slots: createSlots(next, length) }
}

/** Another range can be given as well: only its place is taken over. */
export const changePlace = (
  range: ISlotRange,
  place: Partial<Pick<ISlotRange, 'locationType' | 'location'>>,
): ISlotRange => {
  const { locationType = range.locationType, location = range.location } = place
  const next = { ...range, locationType, location }
  return { ...next, slots: next.slots.map((slot) => ({ ...slot, ...placeOf(next) })) }
}

const byStart = (a: IInterviewSlot, b: IInterviewSlot) =>
  a.startDate.getTime() - b.startDate.getTime()

const lengthOf = (slot: IInterviewSlot) => slot.endDate.getTime() - slot.startDate.getTime()

const pauseBetween = (slot: IInterviewSlot, next: IInterviewSlot) =>
  next.startDate.getTime() - slot.endDate.getTime()

const isSamePlace = (a: IInterviewSlot, b: IInterviewSlot) =>
  (a.location ?? '').trim() === (b.location ?? '').trim() &&
  (a.streamUrl ?? '').trim() === (b.streamUrl ?? '').trim()

/** All runs of two or more slots with the same length, place and pause in between, the longest first. */
const findRuns = (slots: IInterviewSlot[]) => {
  const runs: IInterviewSlot[][] = []
  slots.forEach((first, start) => {
    for (let end = start + 1; end < slots.length; end++) {
      const slot = slots[end]
      const continues =
        lengthOf(slot) === lengthOf(first) &&
        isSamePlace(slot, first) &&
        pauseBetween(slots[end - 1], slot) === pauseBetween(first, slots[start + 1])
      if (!continues) break
      runs.push(slots.slice(start, end + 1))
    }
  })
  return runs.sort((a, b) => b.length - a.length)
}

const toRange = (type: ISlotRange['type'], slots: IInterviewSlot[]): ISlotRange => {
  const streamUrl = (slots[0].streamUrl ?? '').trim()
  return {
    id: nextId(),
    type,
    start: slots[0].startDate,
    end: slots[slots.length - 1].endDate,
    locationType: streamUrl ? 'Online' : 'Onsite',
    location: streamUrl || (slots[0].location ?? '').trim(),
    slots,
  }
}

/**
 * Finds out which slots of a day belong together, so that they can be edited as a range. Booked slots are always on
 * their own, because their time must not change.
 */
export const buildSlotRanges = (slots: IInterviewSlot[]): ISlotRange[] => {
  const booked = slots.filter((slot) => slot.bookedBy)
  const free = slots.filter((slot) => !slot.bookedBy).sort(byStart)

  const taken = new Set<IInterviewSlot>()
  const groups = [...findRuns(free), ...free.map((slot) => [slot])].filter((group) => {
    if (group.some((slot) => taken.has(slot))) {
      return false
    }
    group.forEach((slot) => taken.add(slot))
    return true
  })

  return [
    ...booked.map((slot) => toRange('scheduled', [slot])),
    ...groups.map((group) => toRange(group.length > 1 ? 'range' : 'single', group)),
  ].sort((a, b) => byStart(a.slots[0], b.slots[0]))
}

/** Booked slots keep their time, so an overlap of only booked ones cannot be solved and must not keep others from being saved. */
export const isBlocking = (overlaps: ReadonlySet<IInterviewSlot>) =>
  [...overlaps].some((slot) => !slot.bookedBy)

/** Slots that take place at the same time as another one. */
export const findOverlaps = (slots: IInterviewSlot[]): ReadonlySet<IInterviewSlot> => {
  const overlaps = new Set<IInterviewSlot>()
  const sorted = [...slots].sort(byStart)
  sorted.forEach((slot, index) => {
    for (const later of sorted.slice(index + 1)) {
      if (later.startDate >= slot.endDate) break
      overlaps.add(slot).add(later)
    }
  })
  return overlaps
}
