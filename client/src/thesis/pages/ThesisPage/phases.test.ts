import { describe, expect, test } from 'vitest'
import type { IThesis, IThesisPresentation } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import { currentPhase, phasesOf, upcomingPhasesOf } from './phases'

const { PROPOSAL, WRITING, SUBMITTED, ASSESSED, GRADED, FINISHED, DROPPED_OUT } = ThesisState

const viewer = { student: false, supervisor: false }
const student = { student: true, supervisor: false }
const supervisor = { student: true, supervisor: true }

const now = new Date(2026, 11, 27, 12)
const day = (month: number, date: number) => new Date(2026, month - 1, date, 10).toISOString()

/** A thesis that went through these states, one per month. */
const thesis = (states: ThesisState[], changes: Partial<IThesis> = {}) =>
  ({
    state: states.at(-1),
    states: states.map((state, index) => ({ state, startedAt: day(index + 1, 1), endedAt: '' })),
    endDate: day(12, 31),
    proposals: [{ proposalId: 'p', createdAt: day(1, 15), approvedAt: null }],
    ...changes,
  }) as IThesis

const presentation = (type: string, scheduledAt: string, state = 'SCHEDULED') =>
  ({ presentationId: scheduledAt, type, scheduledAt, state }) as IThesisPresentation

const show = (phases: ReturnType<typeof phasesOf>) =>
  phases.map(({ key, status, detail }) => `${key} ${status}: ${detail}`)

const graded = [PROPOSAL, WRITING, SUBMITTED, ASSESSED, GRADED]

describe('The phases of a thesis for supervisors', () => {
  test.each([
    [[PROPOSAL], ['proposal current: Uploaded 2026-01-15'], 'proposal'],
    [
      [PROPOSAL, WRITING],
      [
        'proposal done: Accepted 2026-02-01',
        'thesis current: Due 2026-12-31',
        'presentation open: Not scheduled yet',
      ],
      'thesis',
    ],
    [
      [PROPOSAL, WRITING, SUBMITTED],
      [
        'proposal done: Accepted 2026-02-01',
        'thesis done: Submitted 2026-03-01',
        'presentation open: Not scheduled yet',
        'assessment current: Not assessed yet',
      ],
      'assessment',
    ],
    [
      [PROPOSAL, WRITING, SUBMITTED, ASSESSED],
      [
        'proposal done: Accepted 2026-02-01',
        'thesis done: Submitted 2026-03-01',
        'presentation open: Not scheduled yet',
        'assessment done: Assessed 2026-04-01',
        'grade current: Not graded yet',
      ],
      'grade',
    ],
    [
      graded,
      [
        'proposal done: Accepted 2026-02-01',
        'thesis done: Submitted 2026-03-01',
        'presentation open: Not scheduled yet',
        'assessment done: Assessed 2026-04-01',
        'grade done: Graded 2026-05-01',
      ],
      'grade',
    ],
    [
      [...graded, FINISHED],
      [
        'proposal done: Accepted 2026-02-01',
        'thesis done: Submitted 2026-03-01',
        'assessment done: Assessed 2026-04-01',
        'grade done: Graded 2026-05-01',
      ],
      'grade',
    ],
    [[PROPOSAL, DROPPED_OUT], ['proposal open: Uploaded 2026-01-15'], 'proposal'],
    [
      [PROPOSAL, WRITING, DROPPED_OUT],
      ['proposal done: Accepted 2026-02-01', 'thesis open: Not submitted'],
      'thesis',
    ],
  ])('%j', (states, phases, current) => {
    const result = phasesOf(thesis(states), supervisor, now)
    expect(show(result)).toEqual(phases)
    expect(currentPhase(result)?.key).toBe(current)
  })
})

describe('After a step back, or a changed assessment of a graded thesis,', () => {
  const assessment = { summary: 'Good' } as IThesis['assessment']
  const grade = { finalGrade: '1.3', feedback: '' } as IThesis['grade']

  test('the bar does not say that the assessment or the grade is missing', () => {
    const assessed = phasesOf(
      thesis([PROPOSAL, WRITING, SUBMITTED], { assessment }),
      supervisor,
      now,
    )
    expect(show(assessed).at(-1)).toBe('assessment current: Assessment added')

    const withGrade = thesis([PROPOSAL, WRITING, SUBMITTED, ASSESSED], { assessment, grade })
    expect(show(phasesOf(withGrade, supervisor, now)).at(-1)).toBe('grade current: Grade added')
    expect(show(phasesOf(withGrade, student, now)).at(-1)).toBe('grade current: Grade added')
  })
})

describe('Who sees which phase', () => {
  const keys = (states: ThesisState[], access: typeof viewer) =>
    phasesOf(thesis(states), access, now).map(({ key }) => key)

  test('students see the grade, but not that there is an assessment', () => {
    expect(keys([PROPOSAL, WRITING, SUBMITTED], student)).toEqual([
      'proposal',
      'thesis',
      'presentation',
    ])
    expect(keys(graded, student)).toEqual(['proposal', 'thesis', 'presentation', 'grade'])
  })

  test('students start with their thesis while it is assessed', () => {
    const phases = phasesOf(thesis([PROPOSAL, WRITING, SUBMITTED]), student, now)
    expect(currentPhase(phases)?.key).toBe('thesis')
  })

  test('others see neither the assessment nor the grade', () => {
    expect(keys([...graded, FINISHED], viewer)).toEqual(['proposal', 'thesis'])
  })

  test('there is no phase for a proposal that was never uploaded', () => {
    const skipped = thesis([PROPOSAL, WRITING], { proposals: [] })
    expect(phasesOf(skipped, viewer, now).map(({ key }) => key)).toEqual(['thesis'])

    const nothing = phasesOf(thesis([PROPOSAL, DROPPED_OUT], { proposals: [] }), supervisor, now)
    expect(nothing).toEqual([])
    expect(currentPhase(nothing)).toBeUndefined()
  })
})

describe('What is still to come', () => {
  test.each([
    [[PROPOSAL], supervisor, ['thesis', 'presentation', 'assessment', 'grade']],
    [[PROPOSAL], student, ['thesis', 'presentation', 'grade']],
    [[PROPOSAL], viewer, ['thesis']],
    [[PROPOSAL, WRITING], supervisor, ['assessment', 'grade']],
    [[PROPOSAL, WRITING, SUBMITTED], supervisor, ['grade']],
    [[PROPOSAL, WRITING, DROPPED_OUT], supervisor, []],
  ])('%j for %j', (states, access, keys) => {
    expect(upcomingPhasesOf(thesis(states), access).map(({ key }) => key)).toEqual(keys)
  })
})

describe('Presentations', () => {
  const phaseWith = (...presentations: IThesisPresentation[]) =>
    show(phasesOf(thesis([PROPOSAL, WRITING], { presentations }), supervisor, now)).at(-1)

  test('shows the next one', () => {
    expect(
      phaseWith(
        presentation('FINAL', day(12, 30), 'DRAFTED'),
        presentation('INTERMEDIATE', day(6, 1)),
      ),
    ).toBe('presentation open: Final 2026-12-30, draft')
  })

  test('is only done after the final one', () => {
    expect(phaseWith(presentation('INTERMEDIATE', day(6, 1)))).toBe(
      'presentation open: Intermediate 2026-06-01',
    )
    expect(phaseWith(presentation('FINAL', day(12, 1)))).toBe('presentation done: Final 2026-12-01')
  })
})

describe('A group without presentations', () => {
  const researchGroup = { presentationsEnabled: false } as IThesis['researchGroup']
  const keys = (phases: { key: string }[]) => phases.map(({ key }) => key)

  test('has no phase for them, neither now nor later', () => {
    const writing = thesis([PROPOSAL, WRITING], { researchGroup })
    expect(keys(phasesOf(writing, supervisor, now))).toEqual(['proposal', 'thesis'])

    const proposing = thesis([PROPOSAL], { researchGroup })
    expect(upcomingPhasesOf(proposing, student).join()).not.toMatch(/presentation/i)
  })
})
