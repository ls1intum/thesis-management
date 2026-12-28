import { useState } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { act, fireEvent, within } from '@testing-library/react'
import { renderWithProviders, screen, userEvent, waitFor } from '@/../test/render'
import UserInformationForm from '@/core/user/components/UserInformationForm/UserInformationForm'
import { AuthenticationContext } from '@/core/providers/AuthenticationContext/context'
import type { IAuthenticationContext } from '@/core/providers/AuthenticationContext/context'
import type { IUser } from '@/core/user/requests/responses/user'

type Respond = (response: unknown) => void

const { doRequest } = vi.hoisted(() => ({ doRequest: vi.fn() }))
vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({ showSimpleError: vi.fn() }))
vi.mock('@/core/components/FilePreview/FilePreview', () => ({
  default: ({ file }: { file: File }) => <p>{file.name}</p>,
}))

/** Requests for stored documents, answered by the test. */
let documents: Map<string, Respond>

const user = {
  userId: 'u1',
  firstName: 'Ada',
  lastName: 'Lovelace',
  avatar: null,
  email: 'ada@example.com',
  universityId: 'ab12cde',
  studyDegree: 'MASTER',
  hasCv: true,
  hasDegreeReport: true,
  hasExaminationReport: false,
  customData: {},
} as unknown as IUser

const updateInformation = vi.fn((..._values: unknown[]) => Promise.resolve())

const Page = ({ initialUser }: { initialUser: IUser }) => {
  const [shownUser, setShownUser] = useState(initialUser)
  const context = {
    user: shownUser,
    // As the server does it: only a document that is sent along is there afterwards
    updateInformation: async (...values: unknown[]) => {
      await updateInformation(...values)
      setShownUser({ ...shownUser, hasCv: !!values[3] })
    },
    updateUser: vi.fn(),
  } as unknown as IAuthenticationContext

  return (
    <MemoryRouter>
      <AuthenticationContext value={context}>
        <UserInformationForm requireCompletion={false} />
      </AuthenticationContext>
    </MemoryRouter>
  )
}

const renderForm = async (shownUser = user) => {
  renderWithProviders(<Page initialUser={shownUser} />)
  await userEvent.click(screen.getByRole('checkbox'))
}

const answer = (path: string, status: number) =>
  act(() =>
    documents.get(`/v2/users/u1/${path}`)?.({
      ok: status === 200,
      status,
      data: status === 200 ? new Blob(['pdf']) : undefined,
    }),
  )

const saveButton = () => screen.getByRole('button', { name: 'Update Information' })
const upload = (label: string, name: string) =>
  fireEvent.change(document.querySelector(`input[type=file][name="${label}"]`) as Element, {
    target: { files: [new File(['new'], name, { type: 'application/pdf' })] },
  })

// The server removes every document that is not part of the request
describe('Stored documents', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    documents = new Map()
    doRequest.mockImplementation((url: string, _options: unknown, respond?: Respond) => {
      if (url.startsWith('/v2/users/')) {
        documents.set(url, respond as Respond)
      } else {
        respond?.({ ok: true, status: 200, data: [] })
      }
      return () => undefined
    })
  })

  test('are waited for before the profile can be saved', async () => {
    await renderForm()
    expect(saveButton()).toBeDisabled()
    // Loading is no problem yet
    expect(screen.queryByText(/stored file/)).not.toBeInTheDocument()

    answer('cv', 200)
    expect(saveButton()).toBeDisabled()

    answer('degree-report', 200)
    await waitFor(() => expect(saveButton()).toBeEnabled())
    await userEvent.click(saveButton())
    const [, , examinationReport, cv, degreeReport] = updateInformation.mock.calls[0]
    expect(examinationReport).toBeUndefined()
    expect(cv).toMatchObject({ name: 'cv-u1.pdf' })
    expect(degreeReport).toMatchObject({ name: 'degree-report-u1.pdf' })
  })

  test('are kept when they could not be loaded, unless a new file is chosen', async () => {
    await renderForm()
    answer('degree-report', 200)
    answer('cv', 500)
    expect(saveButton()).toBeDisabled()
    expect(screen.getByText(/Your stored file could not be loaded\./)).toBeVisible()

    upload('CV', 'new.pdf')
    expect(await screen.findByText('new.pdf')).toBeVisible()
    expect(screen.queryByText(/could not be loaded/)).not.toBeInTheDocument()
    await waitFor(() => expect(saveButton()).toBeEnabled())
  })

  test('name the problem also for bachelor students, who are not asked for a bachelor report', async () => {
    await renderForm({ ...user, hasCv: false, studyDegree: 'BACHELOR' })
    expect(screen.queryByText('Bachelor Report')).not.toBeInTheDocument()

    answer('degree-report', 500)
    expect(screen.getByText('Bachelor Report')).toBeVisible()
    expect(screen.getByText(/could not be loaded/)).toBeVisible()
    expect(saveButton()).toBeDisabled()
  })

  test('that do not exist any more do not block the profile', async () => {
    await renderForm({ ...user, hasDegreeReport: false })
    answer('cv', 404)
    await waitFor(() => expect(saveButton()).toBeEnabled())
    expect(screen.queryByText(/stored file/)).not.toBeInTheDocument()
  })

  const remove = async (name: string) => {
    const field = (await screen.findByText(name)).parentElement as HTMLElement
    await userEvent.click(within(field).getByRole('button'))
  }

  test('can be removed on purpose', async () => {
    await renderForm({ ...user, hasDegreeReport: false })
    answer('cv', 200)
    await remove('cv-u1.pdf')
    await userEvent.click(saveButton())
    expect(updateInformation.mock.calls[0][3]).toBeUndefined()
  })

  test('stay in the form when one is removed, saved and added again', async () => {
    await renderForm({ ...user, hasDegreeReport: false })
    answer('cv', 200)
    await remove('cv-u1.pdf')
    await userEvent.click(saveButton())

    upload('CV', 'new.pdf')
    await screen.findByText('new.pdf')
    await userEvent.click(saveButton())

    expect(screen.getByText('new.pdf')).toBeVisible()
    await userEvent.click(saveButton())
    expect(updateInformation.mock.calls[2][3]).toMatchObject({ name: 'new.pdf' })
  })

  test('can be removed after a new file replaced one that could not be loaded', async () => {
    await renderForm({ ...user, hasDegreeReport: false })
    answer('cv', 500)
    upload('CV', 'new.pdf')
    await screen.findByText('new.pdf')
    await userEvent.click(saveButton())

    await remove('new.pdf')
    expect(screen.queryByText(/could not be loaded/)).not.toBeInTheDocument()
    await userEvent.click(saveButton())
    expect(updateInformation.mock.calls[1][3]).toBeUndefined()
  })
})
