import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, test, vi } from 'vitest'
import { act, render, screen, userEvent } from '@/../test/render'
import SaveBar from '@/core/components/SaveBar/SaveBar'
import EmailTemplateEditPage from './EmailTemplateEditPage'

const doRequest = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

const template = {
  id: 'template-1',
  researchGroup: { id: 'group-1' },
  templateCase: 'APPLICATION_ACCEPTED',
  description: 'Sent to the student',
  subject: 'Accepted',
  bodyHtml: '<p>Hello</p>',
  language: 'en',
}

describe('EmailTemplateEditPage', () => {
  test('keeps what is typed while the template is saved', async () => {
    let finish: (response: object) => void = () => undefined
    doRequest.mockImplementation(
      (url: string, _options: object, done?: (response: object) => void) => {
        if (!done) {
          return new Promise((resolve) => (finish = resolve))
        }
        done({ ok: true, data: url.endsWith('/variables') ? [] : { content: [template] } })
        return () => undefined
      },
    )
    render(
      <MemoryRouter initialEntries={['/group-1/APPLICATION_ACCEPTED']}>
        <Routes>
          <Route path='/:researchGroupId/:templateCase' element={<EmailTemplateEditPage />} />
        </Routes>
        <SaveBar />
      </MemoryRouter>,
    )
    const subject = screen.getByRole('textbox', { name: 'Subject' })

    await userEvent.type(subject, ' today')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await userEvent.type(subject, ' or tomorrow')
    await act(async () => finish({ ok: true, data: { ...template, subject: 'Accepted today' } }))
    expect(subject).toHaveValue('Accepted today or tomorrow')

    await userEvent.click(screen.getByRole('button', { name: 'Discard' }))
    expect(subject).toHaveValue('Accepted today')
  })
})
