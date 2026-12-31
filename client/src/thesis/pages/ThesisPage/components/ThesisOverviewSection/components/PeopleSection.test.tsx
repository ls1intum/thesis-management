import { expect, test } from 'vitest'
import { render, screen, userEvent, within } from '@/../test/render'
import { ThesisContext } from '@/thesis/providers/ThesisProvider/context'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import PeopleSection from './PeopleSection'

const person = (firstName: string) => ({
  userId: firstName,
  universityId: firstName,
  firstName,
  lastName: 'User',
  avatar: null,
})

const thesis = {
  thesisId: 't1',
  metadata: { credits: { Ada: 30 }, titles: {} },
  students: [person('Ada'), person('Alan')],
} as unknown as IThesis

test('Supervisors see the credits of the students who have some', async () => {
  const access = { student: true, supervisor: true, examiner: false, configuration: true }
  render(
    <ThesisContext value={{ thesis, access, updateThesis: () => undefined }}>
      <PeopleSection />
    </ThesisContext>,
  )
  await userEvent.click(screen.getByRole('button', { name: /Ada User/ }))
  await userEvent.click(screen.getByRole('button', { name: /Alan User/ }))

  const credits = screen.getByRole('group', { name: 'Credits for the thesis' })
  expect(within(credits).getByText('30')).toBeVisible()
})
