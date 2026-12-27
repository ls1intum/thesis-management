import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { renderWithProviders, screen, userEvent, waitFor } from '@/../test/render'
import CreateThesisModal from './CreateThesisModal'

const state = vi.hoisted(() => ({ isAdmin: false, groups: [] as unknown[], create: vi.fn() }))
const showSimpleError = vi.hoisted(() => vi.fn())
vi.mock('@/core/utils/notification', () => ({ showSimpleError }))

const person = (name: string) => ({ userId: `id-${name}`, firstName: name, lastName: 'Test' })

vi.mock('@/core/requests/request', () => ({
  doRequest: (
    url: string,
    options: { method: string; data?: unknown; params?: Record<string, string> },
    callback?: (response: unknown) => void,
  ) => {
    if (url === '/v2/theses') {
      return state.create(options.data)
    }
    const groups = options.params?.groups ?? ''
    const response = {
      ok: true,
      status: 200,
      data: {
        content:
          url === '/v2/research-groups'
            ? state.groups
            : [person(groups === 'student' ? 'Sam' : groups === 'supervisor' ? 'Emma' : 'Ada')],
      },
    }
    callback?.(response)
    return callback ? () => undefined : Promise.resolve(response)
  },
}))
vi.mock('@/core/hooks/authentication', async (original) => ({
  ...(await original<object>()),
  useHasGroupAccess: () => state.isAdmin,
}))
vi.mock('@/core/organization/hooks/useOrganization', () => ({
  useOrganization: () => ({ studyPrograms: [] }),
}))

const group = (name: string, head: string) => ({ id: `g-${name}`, name, head: person(head) })

const open = () =>
  renderWithProviders(
    <MemoryRouter>
      <Routes>
        <Route path='/' element={<CreateThesisModal opened onClose={vi.fn()} />} />
        <Route path='/theses/:id' element={<p>Page of the thesis</p>} />
      </Routes>
    </MemoryRouter>,
  )

const choose = async (label: string, option: RegExp | string) => {
  await userEvent.click(screen.getByRole('combobox', { name: label }))
  await userEvent.click(await screen.findByRole('option', { name: option }))
}

const submit = () => userEvent.click(screen.getByRole('button', { name: 'Create thesis' }))

beforeEach(() => {
  vi.clearAllMocks()
  state.isAdmin = false
  state.groups = [group('ASE', 'Grace')]
  state.create.mockResolvedValue({ ok: true, status: 200, data: { thesisId: 't1' } })
})

test('says what is missing', async () => {
  open()
  await screen.findByRole('dialog', { name: 'Create thesis' })
  await submit()
  expect(screen.getByRole('textbox', { name: /Title/ })).toHaveAccessibleDescription(
    'Enter a title',
  )
  expect(screen.getByRole('combobox', { name: 'Students' })).toHaveAccessibleDescription(
    'Choose at least one student',
  )
  expect(state.create).not.toHaveBeenCalled()
})

test('creates a thesis in the only research group, with its head as examiner', async () => {
  open()
  await userEvent.type(await screen.findByRole('textbox', { name: /Title/ }), 'My thesis')
  await choose('Thesis type', 'Master Thesis')
  await choose('Language', 'English')
  await choose('Students', /Sam/)
  await userEvent.keyboard('{Escape}')
  await choose('Supervisors', /Ada/)
  await userEvent.keyboard('{Escape}')
  await submit()

  expect(await screen.findByText('Page of the thesis')).toBeVisible()
  expect(state.create).toHaveBeenCalledWith({
    thesisTitle: 'My thesis',
    thesisType: 'MASTER',
    language: 'ENGLISH',
    studentIds: ['id-Sam'],
    additionalStudentUsernames: [],
    supervisorIds: ['id-Ada'],
    examinerIds: ['id-Grace'],
    researchGroupId: 'g-ASE',
    studyProgramId: null,
  })
})

test('lets only administrators choose the research group', async () => {
  open()
  expect(await screen.findByRole('combobox', { name: 'Research group' })).toBeDisabled()
})

test('asks administrators for one of several research groups', async () => {
  state.isAdmin = true
  state.groups = [group('ASE', 'Grace'), group('Data', 'Alan')]
  open()
  await screen.findByRole('dialog')
  await submit()
  const field = screen.getByRole('combobox', { name: 'Research group' })
  expect(field).toHaveAccessibleDescription('Choose a research group')
  await choose('Research group', 'Data')
  await waitFor(() => expect(field).toHaveValue('Data'))
})
