import { beforeEach, expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import type { ITopic } from '@/core/topic/requests/responses/topic'
import { TopicState } from '@/core/topic/requests/responses/topic'
import ReplaceTopicModal from './ReplaceTopicModal'

const state = vi.hoisted(() => ({
  isAdmin: false,
  groups: [] as unknown[],
  topic: undefined as unknown,
  save: vi.fn(),
}))
const context = vi.hoisted(() => ({ addTopic: vi.fn(), updateTopic: vi.fn() }))

vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))
vi.mock('@/core/topic/providers/TopicsProvider/hooks', () => ({ useTopicsContext: () => context }))
vi.mock('@/core/hooks/authentication', async (original) => ({
  ...(await original<object>()),
  useUser: () => ({ researchGroupId: 'g-own', researchGroupName: 'Own group' }),
  useHasGroupAccess: () => state.isAdmin,
}))
vi.mock('@/core/requests/request', () => ({
  doRequest: (
    url: string,
    options: { method: string; data?: unknown },
    callback?: (response: unknown) => void,
  ) => {
    if (options.method !== 'GET') {
      return state.save(options.method, url, options.data)
    }
    callback?.({
      ok: true,
      status: 200,
      data: url === '/v2/research-groups' ? { content: state.groups } : state.topic,
    })
    return () => undefined
  },
}))

const person = (name: string) => ({ userId: `id-${name}`, firstName: name, lastName: 'Test' })

const draft = {
  topicId: 't1',
  title: 'Old title',
  state: TopicState.DRAFT,
  problemStatement: '<p>Problem</p>',
  examiners: [person('Emma')],
  supervisors: [person('Ada')],
  researchGroup: { id: 'g-ase', name: 'ASE' },
  applicationDeadline: '2020-01-31T00:00:00Z',
} as unknown as ITopic

const onClose = vi.fn()
const open = (topicId?: string) =>
  render(<ReplaceTopicModal opened onClose={onClose} topicId={topicId} />)

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

beforeEach(() => {
  vi.clearAllMocks()
  state.isAdmin = false
  state.groups = []
  state.topic = draft
  state.save.mockResolvedValue({ ok: true, status: 200, data: draft })
})

test('says what is missing, for a draft as well', async () => {
  open()
  await screen.findByRole('dialog', { name: 'Create topic' })
  await press('Save as draft')

  const description = (role: string, name: RegExp | string) =>
    expect(screen.getByRole(role, { name }))
  description('textbox', /^Title/).toHaveAccessibleDescription('Enter a title')
  description('combobox', 'Examiner').toHaveAccessibleDescription('Choose an examiner')
  description('combobox', 'Supervisors').toHaveAccessibleDescription(
    'Choose at least one supervisor',
  )
  expect(screen.getByText('Describe the problem')).toBeVisible()
  expect(state.save).not.toHaveBeenCalled()
})

test('shows everybody except administrators their own research group', async () => {
  open()
  const group = await screen.findByRole('textbox', { name: 'Research group' })
  expect(group).toHaveValue('Own group')
  expect(group).toHaveAttribute('readonly')
})

test('chooses the only research group and its head for administrators', async () => {
  state.isAdmin = true
  state.groups = [{ id: 'g-ase', name: 'ASE', head: person('Grace') }]
  open()
  const group = await screen.findByRole('combobox', { name: 'Research group' })
  await waitFor(() => expect(group).toHaveValue('ASE'))
  expect(screen.getByText('Grace Test')).toBeVisible()
})

test.each([
  ['Save as draft', true],
  ['Publish topic', false],
])('%s sends the changed draft and keeps a deadline in the past', async (button, isDraft) => {
  open('t1')
  const title = await screen.findByRole('textbox', { name: /^Title/ })
  expect(title).toHaveValue('Old title')
  expect(screen.getByText('Ada Test')).toBeVisible()

  await userEvent.clear(title)
  await userEvent.type(title, 'New title')
  await press(button)

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(state.save).toHaveBeenCalledWith('PUT', '/v2/topics/t1', {
    title: 'New title',
    thesisTypes: null,
    problemStatement: '<p>Problem</p>',
    requirements: '',
    goals: '',
    references: '',
    examinerIds: ['id-Emma'],
    supervisorIds: ['id-Ada'],
    researchGroupId: 'g-ase',
    intendedStart: null,
    applicationDeadline: new Date('2020-01-31T00:00:00Z'),
    isDraft,
  })
  expect(context.updateTopic).toHaveBeenCalled()
})

test('does not offer to save a published topic as draft', async () => {
  state.topic = { ...draft, state: TopicState.OPEN }
  open('t1')
  expect(await screen.findByRole('button', { name: 'Save changes' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Save as draft' })).not.toBeInTheDocument()
})
