import { useState } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { act, render, screen, userEvent, waitFor } from '@/../test/render'
import { ThesisContext } from '@/thesis/providers/ThesisProvider/context'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import PeopleSection from './PeopleSection'

const request = vi.hoisted(() => vi.fn())
vi.mock('@/core/requests/request', () => ({ doRequest: request }))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

const person = (firstName: string) => ({
  userId: firstName,
  firstName,
  lastName: 'User',
  avatar: null,
})

const initialThesis = {
  thesisId: 't1',
  metadata: { credits: {}, titles: {} },
  students: [person('Ada'), person('Alan')],
} as unknown as IThesis

const access = { student: true, supervisor: true, examiner: false }

const Page = () => {
  const [thesis, updateThesis] = useState(initialThesis)
  return (
    <ThesisContext value={{ thesis, access, updateThesis }}>
      <PeopleSection />
    </ThesisContext>
  )
}

beforeEach(() => {
  request.mockReset()
})

test('Credits of two students are saved one after the other, so none get lost', async () => {
  const answers: Array<() => void> = []
  request.mockImplementation(
    (_url: string, { data }: { data: { credits: Record<string, number> } }) =>
      new Promise((resolve) => {
        const metadata = { titles: {}, credits: data.credits }
        answers.push(() => resolve({ ok: true, data: { ...initialThesis, metadata } }))
      }),
  )
  render(<Page />)
  await userEvent.click(screen.getByRole('button', { name: /Ada User/ }))
  await userEvent.click(screen.getByRole('button', { name: /Alan User/ }))
  const [ada, alan] = screen.getAllByRole('textbox', { name: 'Credits for the thesis' })
  const [saveAda, saveAlan] = screen.getAllByRole('button', { name: 'Save credits' })
  await userEvent.type(ada, '30')
  await userEvent.type(alan, '15')

  await userEvent.click(saveAda)
  await userEvent.click(saveAlan)
  await userEvent.type(alan, '{Enter}')
  expect(request).toHaveBeenCalledTimes(1)

  act(() => answers[0]())
  await waitFor(() => expect(saveAlan).toBeEnabled())
  await userEvent.click(saveAlan)
  expect(request).toHaveBeenLastCalledWith(
    '/v2/theses/t1/credits',
    expect.objectContaining({ data: { credits: { Ada: 30, Alan: 15 } } }),
  )
})
