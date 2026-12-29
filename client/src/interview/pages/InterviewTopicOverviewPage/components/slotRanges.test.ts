import { describe, expect, it } from 'vitest'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'
import type { ISlotRange } from './slotRanges'
import {
  buildSlotRanges,
  changePlace,
  changeTimes,
  createRange,
  findOverlaps,
  isBlocking,
} from './slotRanges'

const at = (hours: number, minutes = 0) => new Date(2027, 0, 11, hours, minutes)

const slot = (start: Date, end: Date, changes: Partial<IInterviewSlot> = {}): IInterviewSlot => ({
  slotId: `${start.getHours()}:${start.getMinutes()}`,
  startDate: start,
  endDate: end,
  bookedBy: null,
  location: 'Room 1',
  ...changes,
})

const bookedBy = {
  intervieweeId: '1',
  user: { userId: '1', firstName: 'Ada', lastName: 'Lovelace', avatar: null },
  score: null,
  lastInvited: null,
}

const times = (range: ISlotRange) =>
  range.slots.map(({ startDate, endDate }) => [startDate, endDate])

describe('changeTimes', () => {
  it('fills a range with slots and pauses, without a slot that would end too late', () => {
    const range = changeTimes(
      createRange('range'),
      { start: at(9), end: at(11) },
      { duration: 45, pause: 10 },
    )
    expect(times(range)).toEqual([
      [at(9), at(9, 45)],
      [at(9, 55), at(10, 40)],
    ])
  })

  it('calculates the end of a single slot and keeps its place', () => {
    const online = changePlace(createRange('single'), {
      locationType: 'Online',
      location: 'https://example.com',
    })
    const range = changeTimes(online, { start: at(9) }, { duration: 30, pause: 10 })
    expect(range.end).toEqual(at(9, 30))
    expect(range.slots).toEqual([
      {
        slotId: '',
        startDate: at(9),
        endDate: at(9, 30),
        bookedBy: null,
        location: undefined,
        streamUrl: 'https://example.com',
      },
    ])
  })

  it('has no slots without a time or a length', () => {
    const range = createRange('range')
    expect(changeTimes(range, { start: at(9) }, { duration: 30, pause: 0 }).slots).toEqual([])
    expect(
      changeTimes(range, { start: at(9), end: at(10) }, { duration: 0, pause: 0 }).slots,
    ).toEqual([])
    expect(
      changeTimes(range, { start: at(10), end: at(9) }, { duration: 30, pause: 0 }).slots,
    ).toEqual([])
  })
})

describe('changePlace', () => {
  it('takes over the place of another range, but not its times', () => {
    const [range] = buildSlotRanges([slot(at(9), at(10))])
    const online = changePlace(createRange('single'), {
      locationType: 'Online',
      location: 'https://example.com',
    })
    const changed = changePlace(range, online)
    expect(changed).toMatchObject({ id: range.id, start: at(9), end: at(10) })
    expect(changed.slots).toEqual([
      slot(at(9), at(10), { location: undefined, streamUrl: 'https://example.com' }),
    ])
  })
})

describe('buildSlotRanges', () => {
  it('puts slots with the same length, place and pause together', () => {
    const ranges = buildSlotRanges([
      slot(at(14), at(15)),
      slot(at(9), at(9, 30)),
      slot(at(9, 30), at(10)),
      slot(at(10), at(10, 30)),
      slot(at(10, 30), at(11), { location: undefined, streamUrl: 'https://example.com' }),
    ])
    expect(ranges.map(({ type, start, end, location }) => [type, start, end, location])).toEqual([
      ['range', at(9), at(10, 30), 'Room 1'],
      ['single', at(10, 30), at(11), 'https://example.com'],
      ['single', at(14), at(15), 'Room 1'],
    ])
    expect(ranges[1].locationType).toBe('Online')
  })

  it('keeps booked slots on their own', () => {
    const ranges = buildSlotRanges([
      slot(at(9), at(9, 30)),
      slot(at(9, 30), at(10), { bookedBy }),
      slot(at(10), at(10, 30)),
    ])
    expect(ranges.map(({ type }) => type)).toEqual(['range', 'scheduled'])
    expect(ranges.flatMap(({ slots }) => slots)).toHaveLength(3)
  })
})

describe('findOverlaps', () => {
  it('finds slots at the same time, also when one lasts longer than the next ones', () => {
    const long = slot(at(9), at(12))
    const within = slot(at(9, 30), at(10))
    const later = slot(at(11), at(11, 30))
    const after = slot(at(12), at(13))
    expect([...findOverlaps([after, later, long, within])]).toEqual([long, within, later])
  })

  it('do not block saving when all of them are booked, because their times cannot be changed', () => {
    const booked = [slot(at(9), at(10), { bookedBy }), slot(at(9, 30), at(11), { bookedBy })]
    expect(findOverlaps(booked).size).toBe(2)
    expect(isBlocking(findOverlaps(booked))).toBe(false)
    expect(isBlocking(findOverlaps([...booked, slot(at(10, 30), at(11))]))).toBe(true)
  })

  it('allows slots right after each other', () => {
    expect(findOverlaps([slot(at(9), at(10)), slot(at(10), at(11))]).size).toBe(0)
  })
})
