import { describe, expect, test } from 'vitest'
import { GLOBAL_CONFIG } from '@/core/config/global'
import type { IUser } from '@/core/user/requests/responses/user'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import {
  canCreatePresentation,
  canReadThesisComments,
  getThesisSubmissionPortalUrl,
} from '@/thesis/utils/thesis'

describe('canCreatePresentation', () => {
  const student = { student: true }
  const thesis = (...states: ThesisState[]) => ({
    state: states[states.length - 1],
    states: states.map((state) => ({ state, startedAt: '', endedAt: '' })),
  })
  const writing = thesis(ThesisState.PROPOSAL, ThesisState.WRITING)

  test('is possible from the writing phase on until the thesis is closed', () => {
    expect(canCreatePresentation(thesis(ThesisState.PROPOSAL), student)).toBe(false)
    expect(canCreatePresentation(writing, student)).toBe(true)
    expect(canCreatePresentation(thesis(ThesisState.WRITING, ThesisState.GRADED), student)).toBe(
      true,
    )
    for (const closed of [ThesisState.FINISHED, ThesisState.DROPPED_OUT]) {
      expect(canCreatePresentation(thesis(ThesisState.WRITING, closed), student)).toBe(false)
    }
  })

  test('needs access to the thesis and a group that uses presentations', () => {
    expect(canCreatePresentation(writing, { student: false })).toBe(false)
    const researchGroup = { presentationsEnabled: false }
    expect(canCreatePresentation({ ...writing, researchGroup }, student)).toBe(false)
  })
})

describe('getThesisSubmissionPortalUrl', () => {
  test('uses the portal of the thesis school when there is one', () => {
    expect(
      getThesisSubmissionPortalUrl({ submissionPortalUrl: 'https://portal.mgt.tum.de/' }),
    ).toBe('https://portal.mgt.tum.de/')
  })

  test('falls back to the instance default', () => {
    expect(getThesisSubmissionPortalUrl({})).toBe(GLOBAL_CONFIG.thesis_portal_url)
    expect(GLOBAL_CONFIG.thesis_portal_url).toMatch(/^https?:\/\//)
  })
})

describe('canReadThesisComments', () => {
  const thesis = {
    researchGroup: { id: 'group-1' },
    students: [{ userId: 'reader' }],
  } as IThesis
  const reader = (groups: string[], researchGroupId: string | null) =>
    ({ userId: 'reader', groups, researchGroupId }) as IUser

  test('staff of the research group who take part in the thesis can', () => {
    expect(canReadThesisComments(thesis, reader(['advisor'], 'group-1'))).toBe(true)
    expect(canReadThesisComments(thesis, reader(['supervisor'], 'group-1'))).toBe(true)
  })

  test('staff of another research group or without one cannot', () => {
    expect(canReadThesisComments(thesis, reader(['supervisor'], 'group-2'))).toBe(false)
    expect(canReadThesisComments(thesis, reader(['advisor'], null))).toBe(false)
  })

  test('others who can open the thesis cannot', () => {
    const foreign = { ...thesis, students: [] }

    expect(canReadThesisComments(foreign, reader(['student'], null))).toBe(false)
    expect(canReadThesisComments(foreign, reader(['advisor', 'group-admin'], 'group-1'))).toBe(
      false,
    )
    expect(canReadThesisComments(foreign, reader(['admin'], null))).toBe(true)
  })

  test('students and administrators can', () => {
    expect(canReadThesisComments(thesis, reader(['student'], null))).toBe(true)
    expect(canReadThesisComments(thesis, reader(['admin'], null))).toBe(true)
  })
})
