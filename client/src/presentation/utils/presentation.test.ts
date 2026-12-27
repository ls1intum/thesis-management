import { describe, expect, it } from 'vitest'
import { groupByDay, informedPeople, presentationActions } from '@/presentation/utils/presentation'
import type {
  IPublishedPresentation,
  IThesisPresentation,
} from '@/thesis/requests/responses/thesis'

const presentation = (state: string) =>
  ({
    presentationId: '1',
    state,
    createdBy: { userId: 'author' },
  }) as IThesisPresentation

const published = (state: string) =>
  ({ presentationId: '1', state, thesis: { thesisId: '2' } }) as IPublishedPresentation

const allowed = (actions: ReturnType<typeof presentationActions>) =>
  Object.entries(actions)
    .filter(([, isAllowed]) => isAllowed)
    .map(([name]) => name)

const STUDENT = { supervisor: false, student: true }
const SUPERVISOR = { supervisor: true, student: true }
const VISITOR = { supervisor: false, student: false }

describe('presentationActions', () => {
  it('lets supervisors do everything that fits the state', () => {
    expect(allowed(presentationActions(presentation('DRAFTED'), SUPERVISOR, 'other'))).toEqual([
      'canSchedule',
      'canEdit',
      'canDelete',
    ])
    expect(allowed(presentationActions(presentation('SCHEDULED'), SUPERVISOR, 'other'))).toEqual([
      'canEdit',
      'canDelete',
      'canWriteNote',
    ])
  })

  it('lets students change drafts, delete their own and write notes for scheduled presentations', () => {
    expect(allowed(presentationActions(presentation('DRAFTED'), STUDENT, 'author'))).toEqual([
      'canEdit',
      'canDelete',
    ])
    expect(allowed(presentationActions(presentation('DRAFTED'), STUDENT, 'other'))).toEqual([
      'canEdit',
    ])
    expect(allowed(presentationActions(presentation('SCHEDULED'), STUDENT, 'author'))).toEqual([
      'canWriteNote',
    ])
  })

  it('offers nothing to visitors and no note where it is not known', () => {
    expect(allowed(presentationActions(presentation('DRAFTED'), VISITOR, undefined))).toEqual([])
    expect(allowed(presentationActions(published('SCHEDULED'), STUDENT, 'author'))).toEqual([])
  })
})

describe('informedPeople', () => {
  const future = new Date(Date.now() + 60_000)

  it('depends on state, visibility and date', () => {
    expect(informedPeople('SCHEDULED', 'PUBLIC', future)).toMatch(/everyone who was invited/)
    expect(informedPeople('SCHEDULED', 'PRIVATE', future)).toBe('The students')
    expect(informedPeople('DRAFTED', 'PUBLIC', future)).toBeUndefined()
    expect(informedPeople('SCHEDULED', 'PUBLIC', new Date(0))).toBeUndefined()
  })
})

describe('groupByDay', () => {
  it('sorts days and presentations by time', () => {
    const at = (presentationId: string, date: Date) =>
      ({ presentationId, scheduledAt: date.toISOString() }) as IThesisPresentation

    const days = groupByDay([
      at('late', new Date(2026, 11, 28, 15)),
      at('next year', new Date(2027, 0, 2, 9)),
      at('early', new Date(2026, 11, 28, 9)),
    ])

    expect(
      [...days].map(([day, list]) => [day, list.map(({ presentationId }) => presentationId)]),
    ).toEqual([
      ['2026-12-28', ['early', 'late']],
      ['2027-01-02', ['next year']],
    ])
  })
})
