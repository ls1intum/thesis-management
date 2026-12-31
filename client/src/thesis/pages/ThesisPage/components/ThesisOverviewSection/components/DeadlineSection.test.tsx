import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { render, screen, within } from '@/../test/render'
import { formatDate } from '@/core/utils/format'
import { ThesisContext } from '@/thesis/providers/ThesisProvider/context'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import DeadlineSection from './DeadlineSection'

const inDays = (days: number) => new Date(Date.now() + days * 24 * 3600 * 1000).toISOString()

const open = (thesis: Partial<IThesis>, supervisor = false) => {
  render(
    <MemoryRouter>
      <ThesisContext
        value={{
          thesis: { thesisId: 't1', ...thesis } as IThesis,
          access: { student: true, supervisor, examiner: false, configuration: supervisor },
          updateThesis: () => undefined,
        }}
      >
        <DeadlineSection />
      </ThesisContext>
    </MemoryRouter>,
  )
  return within(screen.getByRole('region', { name: 'Submission deadline' }))
}

test.each([ThesisState.PROPOSAL, ThesisState.WRITING])(
  'Students see until when they have to submit and how much time is left (%s)',
  (state) => {
    const endDate = inDays(30)
    const section = open({ state, startDate: inDays(-30), endDate })
    expect(section.getByText(formatDate(endDate))).toBeVisible()
    expect(section.getByText(/^\d+ days left$/)).toBeVisible()
    expect(section.getByRole('progressbar', { name: 'Time used' })).toBeInTheDocument()
  },
)

test('A missing deadline is named, because the dashboard sends students here to check it', () => {
  const section = open({ state: ThesisState.WRITING, startDate: inDays(-30) })
  expect(section.getByText('No end date')).toBeVisible()
  expect(section.queryByRole('link')).not.toBeInTheDocument()
})

test('Supervisors can set a missing deadline', () => {
  const section = open({ state: ThesisState.WRITING, startDate: inDays(-30) }, true)
  expect(section.getByRole('link', { name: 'Set the dates of the thesis' })).toHaveAttribute(
    'href',
    '/theses/t1/configuration',
  )
})

test('No time is running any more after the submission', () => {
  const section = open({
    state: ThesisState.SUBMITTED,
    startDate: inDays(-30),
    endDate: inDays(30),
  })
  expect(section.queryByText(/left/)).not.toBeInTheDocument()
  expect(section.queryByRole('progressbar')).not.toBeInTheDocument()
})
