import { describe, expect, it } from 'vitest'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'
import { InterviewState } from '@/interview/requests/responses/interview'
import { getInterviewState } from './intervieweeState'

const nextSlot: IInterviewSlot = {
  slotId: '1',
  startDate: new Date(2027, 0, 11, 9),
  endDate: new Date(2027, 0, 11, 10),
  bookedBy: null,
}
const lastInvited = new Date(2027, 0, 1)

describe('getInterviewState', () => {
  it.each([
    [InterviewState.UNCONTACTED, { score: -1, nextSlot: null, lastInvited: null }],
    [InterviewState.INVITED, { score: null, nextSlot: null, lastInvited }],
    [InterviewState.SCHEDULED, { score: -1, nextSlot, lastInvited }],
    [InterviewState.COMPLETED, { score: 3, nextSlot, lastInvited }],
  ])('is %s', (state, interviewee) => {
    expect(getInterviewState(interviewee)).toBe(state)
  })

  it('lets people who did not show up be invited again', () => {
    expect(getInterviewState({ score: 0, nextSlot: null, lastInvited })).toBe(
      InterviewState.INVITED,
    )
  })
})
