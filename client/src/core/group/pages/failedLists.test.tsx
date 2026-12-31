import { MemoryRouter, Route, Routes } from 'react-router'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import ResearchGroupAdminPage from './ResearchGroupAdminPage/ResearchGroupAdminPage'
import EmailTemplateEditPage from './ResearchGroupSettingPage/components/EmailTemplateSettings/EmailTemplateEditPage'
import EmailTemplatesOverview from './ResearchGroupSettingPage/components/EmailTemplateSettings/EmailTemplatesOverview'
import ResearchGroupMembers from './ResearchGroupSettingPage/components/MemberSettings/ResearchGroupMembers'

const doRequest = vi.hoisted(() => vi.fn())

vi.mock('@/core/hooks/authentication', () => ({
  useAuthenticationContext: () => ({ user: undefined, updateUser: vi.fn() }),
}))

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

const ada = { userId: 'user-1', firstName: 'Ada', lastName: 'Lovelace', groups: ['supervisor'] }
const group = {
  id: 'group-1',
  name: 'Software Engineering',
  head: ada,
} as unknown as IResearchGroup
const template = {
  id: 'template-1',
  templateCase: 'APPLICATION_ACCEPTED',
  description: 'Sent to the student',
  subject: 'Your application was accepted',
  bodyHtml: '<p>Hello</p>',
}

const contentOf = (url: string) => {
  if (url.endsWith('/members')) return [ada]
  return url.endsWith('/email-templates') ? [template] : [group]
}

let isServerDown: boolean

const renderAt = (element: ReactNode) =>
  render(
    <MemoryRouter initialEntries={['/group-1/APPLICATION_ACCEPTED']}>
      <Routes>
        <Route path='/:researchGroupId/:templateCase' element={element} />
      </Routes>
    </MemoryRouter>,
  )

const tryAgain = async () => {
  isServerDown = false
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
}

describe('Lists of research groups that could not be loaded', () => {
  beforeEach(() => {
    isServerDown = true
    doRequest.mockImplementation(
      (url: string, _options: object, done: (response: object) => void) => {
        const data = url.endsWith('/variables') ? [] : { content: contentOf(url), totalElements: 1 }
        done(isServerDown ? { ok: false, status: 500 } : { ok: true, data })
        return () => undefined
      },
    )
  })

  test('the research groups are not shown as empty', async () => {
    renderAt(<ResearchGroupAdminPage />)
    expect(screen.getByText('The research groups could not be loaded')).toBeVisible()
    expect(screen.queryByText('No research groups yet')).not.toBeInTheDocument()

    await tryAgain()
    expect(screen.getByRole('link', { name: 'Software Engineering' })).toBeVisible()
  })

  test('the members are not shown as empty', async () => {
    renderAt(<ResearchGroupMembers group={group} />)
    expect(screen.getByText('The members could not be loaded')).toBeVisible()
    expect(screen.queryByText('No members yet')).not.toBeInTheDocument()

    await tryAgain()
    expect(screen.getByRole('table', { name: 'Members' })).toHaveTextContent('Ada Lovelace')
  })

  test('the email templates are not shown as empty', async () => {
    renderAt(<EmailTemplatesOverview />)
    expect(screen.getByText('The email templates could not be loaded')).toBeVisible()
    expect(screen.queryByText('No email templates found')).not.toBeInTheDocument()

    await tryAgain()
    expect(screen.getByRole('heading', { name: 'Your application was accepted' })).toBeVisible()
  })

  test('an email template does not look as if it did not exist', async () => {
    renderAt(<EmailTemplateEditPage />)
    expect(screen.getByText('The email template could not be loaded')).toBeVisible()
    expect(screen.queryByText('Page not found')).not.toBeInTheDocument()

    await tryAgain()
    expect(screen.getByRole('textbox', { name: 'Subject' })).toHaveValue(template.subject)
  })
})
