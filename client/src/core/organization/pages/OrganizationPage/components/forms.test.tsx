import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import type { ISchool, IStudyProgram } from '@/core/organization/requests/responses/organization'
import SchoolFormModal from './SchoolFormModal'
import StudyProgramFormModal from './StudyProgramFormModal'

const doRequest = vi.hoisted(() => vi.fn())
vi.mock('@/core/requests/request', () => ({ doRequest }))

const onClose = vi.fn()
const onSaved = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  doRequest.mockResolvedValue({ ok: true, data: {} })
})

const school = (name: string, abbreviation: string, active = true) =>
  ({ id: abbreviation, name, abbreviation, active }) as unknown as ISchool

describe('SchoolFormModal', () => {
  test('says everything that is missing at once and sends nothing', async () => {
    render(<SchoolFormModal opened onClose={onClose} onSaved={onSaved} />)
    await userEvent.type(await screen.findByLabelText('Thesis portal'), 'javascript:alert(1)')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(screen.getByText('Enter a name.')).toBeVisible()
    expect(screen.getByText('Enter an abbreviation.')).toBeVisible()
    expect(screen.getByText(/^Enter an address that starts with/)).toBeVisible()
    await waitFor(() => expect(screen.getByLabelText(/^Name/)).toHaveFocus())
    expect(doRequest).not.toHaveBeenCalled()
  })

  test('stays open with the input when the school cannot be saved', async () => {
    doRequest.mockResolvedValue({ ok: false, status: 409, error: new Error('taken') })
    render(<SchoolFormModal opened onClose={onClose} onSaved={onSaved} />)
    await userEvent.type(await screen.findByLabelText(/^Name/), 'School')
    await userEvent.type(screen.getByLabelText(/^Abbreviation/), 'S')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    await waitFor(() => expect(doRequest).toHaveBeenCalled())
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByLabelText(/^Name/)).toHaveValue('School')
  })
})

describe('StudyProgramFormModal', () => {
  const schools = [school('Management', 'MGT'), school('Old school', 'OLD', false)]

  test('offers only active schools', async () => {
    render(<StudyProgramFormModal opened schools={schools} onClose={onClose} onSaved={onSaved} />)
    await userEvent.click(await screen.findByRole('combobox', { name: 'School' }))
    expect(await screen.findAllByRole('option')).toHaveLength(1)
    expect(screen.getByRole('option', { name: 'Management (MGT)' })).toBeInTheDocument()
  })

  test('keeps an inactive school that is already assigned', async () => {
    const studyProgram = {
      id: 'p1',
      name: 'Informatics',
      key: 'INFORMATICS',
      school: schools[1],
    } as unknown as IStudyProgram
    render(
      <StudyProgramFormModal
        opened
        studyProgram={studyProgram}
        schools={schools}
        onClose={onClose}
        onSaved={onSaved}
      />,
    )
    expect(await screen.findByRole('combobox', { name: 'School' })).toHaveValue('Old school (OLD)')
  })
})
