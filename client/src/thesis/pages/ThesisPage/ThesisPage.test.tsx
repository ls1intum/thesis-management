import type { Editor } from '@tiptap/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { act, render, screen, userEvent, waitFor, within } from '@/../test/render'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import ThesisPage from './ThesisPage'

const { PROPOSAL, WRITING, SUBMITTED, ASSESSED, GRADED } = ThesisState

const server = vi.hoisted(() => ({ respond: vi.fn() }))
vi.mock('@/core/requests/request', () => ({
  doRequest: (
    url: string,
    options: { method: string; data?: unknown },
    callback?: (response: unknown) => void,
  ) => {
    const data = server.respond(`${options.method} ${url}`, options.data)
    const response = { ok: true, status: 200, data }
    callback?.(response)
    return callback ? () => undefined : Promise.resolve(response)
  },
}))

const user = vi.hoisted((): { userId: string; groups: string[]; researchGroupId?: string } => ({
  userId: 'examiner',
  groups: ['supervisor'],
}))
vi.mock('@/core/hooks/authentication', () => ({
  useUser: () => user,
  useLoggedInUser: () => user,
  useHasGroupAccess: () => false,
  useManagementAccess: () => true,
}))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

const person = (userId: string, firstName: string) => ({
  userId,
  firstName,
  lastName: 'User',
  avatar: null,
})

/** A thesis that went through these states. The logged-in user is its examiner. */
const thesisIn = (states: ThesisState[], changes: Partial<IThesis> = {}) =>
  ({
    thesisId: 't1',
    title: 'Compilers for everyone',
    type: 'MASTER',
    language: 'ENGLISH',
    visibility: 'PRIVATE',
    state: states.at(-1),
    states: states.map((state, index) => ({
      state,
      startedAt: `2026-0${index + 1}-01T10:00:00Z`,
      endedAt: `2026-0${index + 2}-01T10:00:00Z`,
    })),
    startDate: null,
    endDate: null,
    createdAt: '2026-01-01T10:00:00Z',
    metadata: { credits: {}, titles: {} },
    researchGroup: { id: 'g1', name: 'Compilers' },
    students: [person('student', 'Ada')],
    examiners: [person('examiner', 'Grace')],
    assessment: null,
    grade: null,
    ...changes,
  }) as IThesis

let stored: IThesis

const open = (thesis: IThesis, search = '') => {
  stored = thesis
  return render(
    <MemoryRouter initialEntries={[`/theses/t1${search}`]}>
      <Routes>
        <Route path='/theses/:thesisId' element={<ThesisPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  server.respond.mockReset()
  server.respond.mockImplementation((request: string, data: { primaryTitle: string }) => {
    switch (request) {
      case 'GET /v2/theses/t1':
        return stored
      case 'PUT /v2/theses/t1/info':
        // Every answer of the server consists of new objects, also where nothing has changed
        stored = structuredClone({ ...stored, title: data.primaryTitle })
        return stored
      case 'GET /v2/research-group-settings/g1/grading-scheme':
        return { components: [{ name: 'Written work', weight: 100, isBonus: false }] }
      default:
        return { content: [], totalElements: 0, totalPages: 0 }
    }
  })
})

const phases = () => within(screen.getByRole('navigation', { name: 'Phases' }))
const openPhase = (name: RegExp) => userEvent.click(phases().getByRole('link', { name }))

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const field = (name: string) => screen.getByRole('textbox', { name })
const typeRichText = (name: string, content: string) =>
  // jsdom has no layout, so typing goes through the editor that tiptap attaches to its element
  act(
    () =>
      void (field(name) as unknown as { editor: Editor }).editor.commands.insertContent(content),
  )
const closeDialog = async () => {
  await press('Cancel')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
}

/** Changes the thesis in the column next to the phase. */
const saveTitle = async (title: string) => {
  await press('Edit details')
  await userEvent.clear(field('English title'))
  await userEvent.type(field('English title'), title)
  await press('Save details')
  expect(await screen.findByRole('heading', { level: 1, name: title })).toBeVisible()
}

describe('What is typed but not submitted', () => {
  test('stays in the assessment while another phase is open and the thesis is updated', async () => {
    open(thesisIn([PROPOSAL, WRITING, SUBMITTED]))
    await press('Add assessment')
    typeRichText('Summary', 'A solid thesis')
    await userEvent.type(field('Grade'), '1,7')
    await closeDialog()

    await openPhase(/Thesis/)
    expect(screen.queryByRole('button', { name: 'Add assessment' })).not.toBeInTheDocument()
    await saveTitle('Parsers')
    await openPhase(/Assessment/)

    await press('Add assessment')
    expect(field('Summary')).toHaveTextContent('A solid thesis')
    expect(field('Grade')).toHaveValue('1.7')
    expect(field('Grade suggestion')).toHaveValue('1.7')
  })

  test('stays in the final grade while another phase is open and the thesis is updated', async () => {
    open(thesisIn([PROPOSAL, WRITING, SUBMITTED, ASSESSED]))
    await press('Add final grade')
    await userEvent.type(field('Final grade'), '1.3')
    typeRichText('Feedback', 'Well done')
    await closeDialog()

    await openPhase(/Assessment/)
    expect(screen.queryByRole('button', { name: 'Add final grade' })).not.toBeInTheDocument()
    await saveTitle('Parsers')
    await openPhase(/Grade/)

    await press('Add final grade')
    expect(field('Final grade')).toHaveValue('1.3')
    expect(field('Feedback')).toHaveTextContent('Well done')
  })
})

test('A dialog shows what was saved the next time', async () => {
  open(thesisIn([PROPOSAL, WRITING, SUBMITTED, ASSESSED]))
  await press('Add final grade')
  await userEvent.type(field('Final grade'), '1.3')
  typeRichText('Feedback', 'Well done')

  const { states } = thesisIn([PROPOSAL, WRITING, SUBMITTED, ASSESSED, GRADED])
  server.respond.mockReturnValue({
    state: GRADED,
    states,
    visibility: 'PRIVATE',
    grade: { finalGrade: '1.3', feedback: '<p>Well done, as saved</p>' },
  })
  await press('Submit grade')

  await userEvent.click(await screen.findByRole('button', { name: 'Edit final grade' }))
  expect(field('Final grade')).toHaveValue('1.3')
  expect(field('Feedback')).toHaveTextContent('Well done, as saved')
})

describe('The phase in the address', () => {
  test('is opened if the thesis has it', () => {
    open(thesisIn([PROPOSAL, WRITING]), '?phase=presentation')
    expect(phases().getByRole('link', { name: /Presentation/ })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('button', { name: 'Create presentation draft' })).toBeVisible()
  })

  test('does not matter as long as the thesis does not have it: the current phase is shown', () => {
    open(thesisIn([PROPOSAL]), '?phase=presentation')
    expect(phases().getByRole('link', { name: /Current phase:\s*Proposal/ })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('button', { name: 'Upload proposal' })).toBeVisible()
    expect(phases().queryByRole('link', { name: /Presentation/ })).not.toBeInTheDocument()
  })
})

describe('The comments of a finished public thesis', () => {
  const publicThesis = () =>
    thesisIn([PROPOSAL, WRITING, SUBMITTED, ASSESSED, GRADED, ThesisState.FINISHED], {
      visibility: 'PUBLIC',
      examiners: [person('somebody', 'Alan')],
    } as Partial<IThesis>)

  afterEach(() => {
    delete user.researchGroupId
  })

  test('are not requested for staff of another research group, who may not read them', () => {
    user.researchGroupId = 'g2'
    open(publicThesis(), '?phase=thesis')

    expect(phases().getByRole('link', { name: /Thesis/ })).toHaveAttribute('aria-current')
    expect(screen.queryByRole('region', { name: 'Comments' })).not.toBeInTheDocument()
    expect(server.respond).not.toHaveBeenCalledWith('GET /v2/theses/t1/comments', undefined)
  })

  test('are not requested for the examiner of the thesis either after a change of the group', () => {
    user.researchGroupId = 'g2'
    open(
      { ...publicThesis(), examiners: [person('examiner', 'Grace')] } as IThesis,
      '?phase=thesis',
    )

    expect(phases().getByRole('link', { name: /Thesis/ })).toHaveAttribute('aria-current')
    expect(screen.queryByRole('region', { name: 'Comments' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Internal comments' })).not.toBeInTheDocument()
    expect(server.respond).not.toHaveBeenCalledWith('GET /v2/theses/t1/comments', undefined)
  })

  test('are shown to the examiner, but not to others in the same research group', () => {
    user.researchGroupId = 'g1'
    const { unmount } = open(publicThesis(), '?phase=thesis')
    expect(screen.queryByRole('region', { name: 'Comments' })).not.toBeInTheDocument()
    expect(server.respond).not.toHaveBeenCalledWith('GET /v2/theses/t1/comments', undefined)
    unmount()

    open(
      { ...publicThesis(), examiners: [person('examiner', 'Grace')] } as IThesis,
      '?phase=thesis',
    )
    expect(screen.getByRole('region', { name: 'Comments' })).toBeInTheDocument()
    expect(server.respond).toHaveBeenCalledWith('GET /v2/theses/t1/comments', undefined)
  })
})
