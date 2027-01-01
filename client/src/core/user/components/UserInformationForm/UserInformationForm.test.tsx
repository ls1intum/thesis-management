import type { ComponentProps } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { act, find, fireEvent, render, screen, userEvent, waitFor, within } from '@/../test/render'
import type { IStudyProgram } from '@/core/organization/requests/responses/organization'
import type { IAuthenticationContext } from '@/core/providers/AuthenticationContext/context'
import { AuthenticationContext } from '@/core/providers/AuthenticationContext/context'
import UserInformationForm from '@/core/user/components/UserInformationForm/UserInformationForm'
import type { IUser } from '@/core/user/requests/responses/user'

type Respond = (response: { ok: boolean; status: number; data?: unknown }) => void

let studyPrograms: IStudyProgram[] = []
/** Requests for stored documents that are not answered yet. */
let documents: Map<string, Respond>

const { doRequest, showSimpleError } = vi.hoisted(() => ({
  doRequest: vi.fn(),
  showSimpleError: vi.fn(),
}))

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({ showSimpleError, showSimpleSuccess: vi.fn() }))

const newUser = {
  userId: 'u1',
  firstName: 'Ada',
  lastName: 'Lovelace',
  avatar: null,
  email: 'ada@example.com',
  matriculationNumber: '01234567',
  universityId: 'ab12cde',
  hasCv: false,
  hasDegreeReport: false,
  hasExaminationReport: false,
  customData: {},
} as unknown as IUser

const completeUser: IUser = {
  ...newUser,
  gender: 'FEMALE',
  nationality: 'GB',
  studyDegree: 'BACHELOR',
  studyProgramId: 'p1',
  enrolledAt: new Date(Date.now() - 800 * 24 * 3600 * 1000).toISOString(),
  interests: '<p>Engines</p>',
  projects: '<p>Notes</p>',
  specialSkills: '<p>Mathematics</p>',
  hasCv: true,
  hasExaminationReport: true,
}

const updateInformation = vi.fn(() => Promise.resolve())

const renderForm = (
  user: IUser,
  props: Partial<ComponentProps<typeof UserInformationForm>> = {},
) => {
  const page = (shownUser: IUser) => (
    <MemoryRouter>
      <AuthenticationContext
        value={
          {
            user: shownUser,
            updateInformation,
            updateUser: vi.fn(),
          } as unknown as IAuthenticationContext
        }
      >
        <UserInformationForm requireCompletion submitLabel='Save' {...props} />
      </AuthenticationContext>
    </MemoryRouter>
  )
  const { rerender } = render(page(user))
  return { changeUser: (next: IUser) => rerender(page(next)) }
}

const answerDocuments = (ok = true, status = ok ? 200 : 500) =>
  act(() => {
    for (const respond of documents.values()) {
      respond({ ok, status, data: ok ? new Blob(['pdf']) : undefined })
    }
  })

const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }))
const acceptPrivacy = () => userEvent.click(screen.getByRole('checkbox', { name: /privacy/ }))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  URL.createObjectURL = vi.fn(() => 'blob:document')
  URL.revokeObjectURL = vi.fn()
  documents = new Map()
  studyPrograms = [{ id: 'p1', key: 'INFORMATICS', name: 'Informatics' }]
  doRequest.mockImplementation((url: string, _options: unknown, respond?: Respond) => {
    if (url === '/v2/study-programs') {
      respond?.({ ok: true, status: 200, data: studyPrograms })
    } else if (url === '/v2/schools') {
      respond?.({ ok: true, status: 200, data: [] })
    } else if (respond) {
      documents.set(url, respond)
    }
    return () => undefined
  })
})

describe('Entries', () => {
  test('from the university account are shown but not editable', () => {
    renderForm(newUser)
    const account = screen.getByRole('region', { name: 'University account' })
    for (const [label, value] of [
      ['Name', 'Ada Lovelace'],
      ['Email', 'ada@example.com'],
      ['Matriculation number', '01234567'],
    ]) {
      expect(within(account).getByRole('group', { name: label })).toHaveTextContent(value)
    }
    expect(within(account).queryByRole('textbox')).not.toBeInTheDocument()
  })

  test('that are missing are named, starting with the first one', async () => {
    renderForm(newUser)
    await save()

    for (const message of [
      'Choose your gender.',
      'Choose your nationality.',
      'Choose your current degree.',
      'Choose your study program.',
      'Enter your semester.',
      'Describe your interests.',
      'Describe your projects.',
      'Describe your skills.',
      'Choose your examination report.',
      'Choose your CV.',
      'Read the privacy notice and agree to it.',
    ]) {
      expect(screen.getByText(message)).toBeInTheDocument()
    }
    // Not everybody has one already, so nobody is kept from applying
    expect(screen.getByRole('group', { name: 'Bachelor report' })).not.toHaveTextContent(
      /choose your/i,
    )
    expect(updateInformation).not.toHaveBeenCalled()
    expect(screen.getByRole('combobox', { name: /^Gender/ })).toHaveFocus()
  })

  test('are optional in the settings, except for the consent', async () => {
    const onComplete = vi.fn()
    renderForm(newUser, { requireCompletion: false, onComplete })
    await save()
    expect(screen.getByText('Read the privacy notice and agree to it.')).toBeInTheDocument()
    expect(screen.queryByText('Choose your gender.')).not.toBeInTheDocument()

    await acceptPrivacy()
    await save()
    await waitFor(() => expect(onComplete).toHaveBeenCalled())
  })

  test('that are optional can be taken back', async () => {
    renderForm(completeUser, { requireCompletion: false })
    answerDocuments()
    for (const name of ['Gender', 'Current degree']) {
      await userEvent.click(screen.getByRole('combobox', { name }))
      await userEvent.click(await screen.findByRole('option', { name: 'Not specified' }))
      expect(screen.getByRole('combobox', { name })).toHaveTextContent('Not specified')
    }
    await acceptPrivacy()
    await save()
    await waitFor(() =>
      expect(updateInformation).toHaveBeenCalledWith(
        expect.objectContaining({ gender: null, studyDegree: null }),
        undefined,
        expect.anything(),
        expect.anything(),
        undefined,
      ),
    )
  })

  test('that are required cannot be taken back', async () => {
    renderForm(completeUser)
    await userEvent.click(screen.getByRole('combobox', { name: /^Gender/ }))
    await screen.findByRole('listbox')
    expect(screen.queryByRole('option', { name: 'Not specified' })).not.toBeInTheDocument()
  })

  test('name the study program although the list of programs is missing', () => {
    studyPrograms = []
    renderForm({ ...completeUser, studyProgram: 'Informatics' })
    expect(screen.getByRole('combobox', { name: /^Study program/ })).toHaveValue('Informatics')
  })

  test('are sent with the stored documents, the enrolment date as it was', async () => {
    const onComplete = vi.fn()
    renderForm(completeUser, { onComplete })
    answerDocuments()
    await acceptPrivacy()
    await save()

    await waitFor(() => expect(onComplete).toHaveBeenCalled())
    expect(updateInformation).toHaveBeenCalledExactlyOnceWith(
      {
        firstName: 'Ada',
        lastName: 'Lovelace',
        gender: 'FEMALE',
        nationality: 'GB',
        studyDegree: 'BACHELOR',
        studyProgramId: 'p1',
        // Only whole semesters are shown. Saving must not turn 4.4 semesters into 4.
        enrolledAt: new Date(completeUser.enrolledAt ?? ''),
        interests: '<p>Engines</p>',
        projects: '<p>Notes</p>',
        specialSkills: '<p>Mathematics</p>',
        customData: { GITHUB: '' },
      },
      undefined,
      expect.objectContaining({ name: 'examination-report-u1.pdf' }),
      expect.objectContaining({ name: 'cv-u1.pdf' }),
      undefined,
    )
  })

  test('move the enrolment date with the semester', async () => {
    renderForm(completeUser)
    answerDocuments()
    const semester = screen.getByRole('textbox', { name: /^Semester/ })
    expect(semester).toHaveValue('4')
    await userEvent.clear(semester)
    await userEvent.type(semester, '6')
    await acceptPrivacy()
    await save()

    await waitFor(() => expect(updateInformation).toHaveBeenCalled())
    const [{ enrolledAt }] = updateInformation.mock.calls[0] as unknown as [{ enrolledAt: Date }]
    const years = (Date.now() - enrolledAt.getTime()) / (365 * 24 * 3600 * 1000)
    expect(years).toBeCloseTo(3, 1)
  })

  test('count from the first semester, also when the studies start later', () => {
    const nextMonth = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString()
    renderForm({ ...completeUser, enrolledAt: nextMonth })
    expect(screen.getByRole('textbox', { name: /^Semester/ })).toHaveValue('1')
  })

  test('stay when only the user changes, such as after a picture was imported', async () => {
    const { changeUser } = renderForm(newUser)
    const github = screen.getByRole('textbox', { name: /github/i })
    await userEvent.type(github, 'ada')
    changeUser({ ...newUser, avatar: 'new.png' })
    expect(github).toHaveValue('ada')
  })

  test('stay when they could not be saved', async () => {
    updateInformation.mockRejectedValueOnce(new Error('The server is not available.'))
    const onComplete = vi.fn()
    renderForm(completeUser, { onComplete })
    answerDocuments()
    await acceptPrivacy()
    await save()
    await waitFor(() =>
      expect(showSimpleError).toHaveBeenCalledWith('The server is not available.'),
    )
    expect(onComplete).not.toHaveBeenCalled()
  })
})

// The server removes every document that is not part of the request
describe('Stored documents', () => {
  const settings = { requireCompletion: false }

  test('are not deleted by saving before they are loaded', async () => {
    renderForm(completeUser, settings)
    await acceptPrivacy()
    await save()
    expect(updateInformation).not.toHaveBeenCalled()
    expect(screen.getAllByText('Your stored file is still loading.')).toHaveLength(2)

    answerDocuments()
    expect(screen.queryByText('Your stored file is still loading.')).not.toBeInTheDocument()
    await save()
    await waitFor(() => expect(updateInformation).toHaveBeenCalled())
  })

  test('are not deleted when they could not be loaded', async () => {
    renderForm(completeUser, settings)
    answerDocuments(false)
    await acceptPrivacy()
    await save()
    expect(updateInformation).not.toHaveBeenCalled()
    expect(
      screen.getAllByText(
        'Your stored file could not be loaded. Reload the page or choose the file again.',
      ),
    ).toHaveLength(2)
  })

  test('are not replaced or deleted by a file that is chosen while they are loading', async () => {
    renderForm(completeUser, settings)
    const cv = screen.getByRole('group', { name: 'CV' })
    expect(within(cv).getByText('Loading your stored file')).toBeInTheDocument()
    fireEvent.change(find('input', cv), {
      target: { files: [new File(['new'], 'new.pdf', { type: 'application/pdf' })] },
    })
    expect(within(cv).queryByRole('button', { name: 'Remove file' })).not.toBeInTheDocument()

    answerDocuments()
    expect(within(cv).getByTitle('cv-u1.pdf')).toBeInTheDocument()
    expect(within(cv).queryByText('Loading your stored file')).not.toBeInTheDocument()
  })

  test('are not deleted by taking back the file that should replace one that could not be loaded', async () => {
    renderForm(completeUser, settings)
    answerDocuments(false)
    // Said at once: the field would look as if there was no file
    expect(screen.getAllByText(/could not be loaded/)).toHaveLength(2)

    const upload = (name: string) =>
      userEvent.upload(
        find<HTMLInputElement>('input', screen.getByRole('group', { name })),
        new File(['new'], 'new.pdf', { type: 'application/pdf' }),
      )
    await upload('CV')
    await upload('Examination report')
    const cv = screen.getByRole('group', { name: 'CV' })
    await userEvent.click(await within(cv).findByRole('button', { name: 'Remove file' }))
    await acceptPrivacy()
    await save()
    expect(updateInformation).not.toHaveBeenCalled()
    expect(within(cv).getByText(/could not be loaded/)).toBeInTheDocument()

    await upload('CV')
    await save()
    await waitFor(() => expect(updateInformation).toHaveBeenCalled())
    expect((updateInformation.mock.calls[0] as unknown[])[3]).toMatchObject({ name: 'new.pdf' })

    // Now the server has the new file, so removing it is meant
    await userEvent.click(within(cv).getByRole('button', { name: 'Remove file' }))
    await save()
    await waitFor(() => expect(updateInformation).toHaveBeenCalledTimes(2))
    expect((updateInformation.mock.calls[1] as unknown[])[3]).toBeUndefined()
  })

  test('that do not exist any more do not block the form', async () => {
    renderForm(completeUser, settings)
    answerDocuments(false, 404)
    await acceptPrivacy()
    await save()
    await waitFor(() => expect(updateInformation).toHaveBeenCalled())
  })

  test('can be removed', async () => {
    renderForm(completeUser, settings)
    answerDocuments()
    const cv = await screen.findByRole('group', { name: 'CV' })
    await userEvent.click(within(cv).getByRole('button', { name: 'Remove file' }))
    await acceptPrivacy()
    await save()
    await waitFor(() => expect(updateInformation).toHaveBeenCalled())
    expect((updateInformation.mock.calls[0] as unknown[])[3]).toBeUndefined()
  })

  test('stay in the form when one is removed, saved and added again', async () => {
    const { changeUser } = renderForm(completeUser, settings)
    answerDocuments()
    documents.clear()
    const cv = await screen.findByRole('group', { name: 'CV' })
    await userEvent.click(within(cv).getByRole('button', { name: 'Remove file' }))
    await acceptPrivacy()
    await save()
    changeUser({ ...completeUser, hasCv: false })

    await userEvent.upload(
      find<HTMLInputElement>('input', cv),
      new File(['new'], 'new.pdf', { type: 'application/pdf' }),
    )
    await save()
    changeUser(completeUser)
    expect(documents.size).toBe(0)

    await save()
    await waitFor(() => expect(updateInformation).toHaveBeenCalledTimes(3))
    expect((updateInformation.mock.calls[2] as unknown[])[3]).toMatchObject({ name: 'new.pdf' })
  })
})

test('A bachelor student is not asked for a bachelor report', () => {
  renderForm(completeUser)
  expect(screen.getByRole('group', { name: 'CV' })).toBeInTheDocument()
  expect(screen.queryByRole('group', { name: 'Bachelor report' })).not.toBeInTheDocument()
})

test('The privacy notice opens in a new tab, so nothing is lost', () => {
  renderForm(newUser)
  expect(screen.getByRole('link', { name: 'privacy notice' })).toHaveAttribute('target', '_blank')
})

test.each([
  ['is deactivated', [{ id: 'p1', key: 'OLD', name: 'Discontinued', active: false }]],
  ['is configured', []],
])('The study program is optional when none %s', async (_, programs) => {
  studyPrograms = programs
  renderForm(newUser)
  await save()
  expect(screen.queryByText('Choose your study program.')).not.toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: /^Study program/ })).not.toBeRequired()
})
