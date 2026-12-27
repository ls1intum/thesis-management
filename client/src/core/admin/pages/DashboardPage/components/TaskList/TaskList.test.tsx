import { beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { renderWithProviders, screen, userEvent, within } from '@/../test/render'
import type { ITask } from '@/core/admin/requests/responses/dashboard'
import type { ApiResponse } from '@/core/requests/request'
import TaskList from './TaskList'

const request = vi.hoisted(() => ({ respond: vi.fn() }))
vi.mock('@/core/requests/request', () => ({
  doRequest: (
    _url: string,
    _options: unknown,
    callback: (response: ApiResponse<ITask[]>) => void,
  ) => {
    callback(request.respond() as ApiResponse<ITask[]>)
    return () => undefined
  },
}))
const showSimpleError = vi.hoisted(() => vi.fn())
vi.mock('@/core/utils/notification', () => ({ showSimpleError }))

const task = (title: string, extra: Partial<ITask> = {}): ITask => ({
  title,
  subtitle: 'Anomaly Detection',
  actionLabel: 'Open thesis',
  link: '/theses/1',
  priority: 50,
  ...extra,
})

const renderList = () =>
  renderWithProviders(
    <MemoryRouter>
      <TaskList />
    </MemoryRouter>,
  )

const renderTasks = (tasks: ITask[]) => {
  request.respond.mockReturnValue({ ok: true, status: 200, data: tasks })
  renderList()
}

const entries = () => within(screen.getByRole('list')).getAllByRole('listitem')

beforeEach(() => vi.clearAllMocks())

describe('Tasks', () => {
  test('say what to do, for which thesis, and what the link does', () => {
    renderTasks([
      task('Review the proposal of Ada Lovelace', { actionLabel: 'Review proposal' }),
      task('Review 8 applications', {
        subtitle: undefined,
        actionLabel: 'Review applications',
        link: '/applications',
      }),
    ])

    expect(screen.getByRole('region', { name: 'Waiting for you' })).toBeVisible()
    expect(entries()).toHaveLength(2)
    expect(entries()[0]).toHaveTextContent('Review the proposal of Ada LovelaceAnomaly Detection')
    expect(within(entries()[0]).getByRole('link', { name: 'Review proposal' })).toHaveAttribute(
      'href',
      '/theses/1',
    )
    expect(within(entries()[1]).getByRole('link', { name: 'Review applications' })).toHaveAttribute(
      'href',
      '/applications',
    )
  })

  test('open other websites in a new tab', () => {
    renderTasks([task('Get familiar with writing', { link: 'https://example.com/guide' })])

    const link = screen.getByRole('link', { name: 'Open thesis' })
    expect(link).toHaveAttribute('href', 'https://example.com/guide')
    expect(link).toHaveAttribute('target', '_blank')
  })

  test('are all shown if two of them are the same', () => {
    renderTasks([task('Confirm the presentation of Ada'), task('Confirm the presentation of Ada')])
    expect(entries()).toHaveLength(2)
  })

  test('beyond the fifth are shown on demand', async () => {
    renderTasks(Array.from({ length: 8 }, (_, index) => task(`Task ${index + 1}`)))
    expect(entries()).toHaveLength(5)

    await userEvent.click(screen.getByRole('button', { name: 'Show all 8 tasks' }))
    expect(entries()).toHaveLength(8)
    // The button is gone, so the focus goes to the first entry that was hidden
    expect(within(entries()[5]).getByRole('link')).toHaveFocus()
  })

  test('take no space if there are none', () => {
    renderTasks([])
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  test('that could not be loaded are reported', () => {
    request.respond.mockReturnValue({ ok: false, status: 500, error: new Error('x') })
    renderList()

    expect(showSimpleError).toHaveBeenCalledOnce()
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })
})
