import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, renderWithProviders, screen, userEvent, waitFor } from '@/../test/render'
import GanttChart from '@/thesis/components/GanttChart/GanttChart'
import type { IGanttChartDataElement } from '@/thesis/components/GanttChart/context'

const now = Date.now()
const DAY = 86_400_000

const item: IGanttChartDataElement = {
  id: 'thesis-1',
  groupId: 'group-1',
  groupNode: 'Group',
  columns: ['Student Name'],
  timeline: [
    { id: 'WRITING', startDate: new Date(now - DAY), endDate: new Date(now), color: 'blue' },
  ],
  events: [],
}

const onItemClick = vi.fn()

const renderChart = () =>
  renderWithProviders(
    <GanttChart
      columns={[{ label: 'Student', width: '10rem' }]}
      data={[item]}
      renderPreview={(_item, timelineItem) => `Preview of ${timelineItem?.id ?? 'the whole item'}`}
      onItemClick={onItemClick}
      minRange={[now - 100 * DAY, now + 100 * DAY]}
      rangeStorageKey='test'
    />,
  )

const row = () => screen.getByRole('button', { name: 'Student Name' })

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})

describe('The preview of an item', () => {
  it('opens on hover, follows the hovered part, and closes when the mouse leaves', async () => {
    const { container } = renderChart()
    await userEvent.hover(row())
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Preview of the whole item')

    const part = container.querySelector<HTMLElement>('[data-part="WRITING"]')
    expect(part).not.toBeNull()
    fireEvent.mouseEnter(part as HTMLElement)
    expect(screen.getByRole('tooltip')).toHaveTextContent('Preview of WRITING')

    await userEvent.unhover(row())
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
  })

  it('does not open on a touch tap, which only emulates hover', async () => {
    renderChart()
    await userEvent.setup().pointer({ keys: '[TouchA]', target: row() })
    expect(onItemClick).toHaveBeenCalledWith(item)
    // Longer than the delay of the preview
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('closes when the item is clicked, so it cannot cover the opened dialog', async () => {
    renderChart()
    await userEvent.hover(row())
    await screen.findByRole('tooltip')
    await userEvent.click(row())
    expect(onItemClick).toHaveBeenCalledWith(item)
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
  })
})

describe('The timeline', () => {
  it('can be used with the keyboard', async () => {
    renderChart()
    row().focus()
    await userEvent.keyboard('{Enter}')
    expect(onItemClick).toHaveBeenCalledWith(item)
  })

  it('hides the items of a group on demand', async () => {
    renderChart()
    const group = screen.getByRole('button', { name: 'Group' })
    expect(group).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(group)
    expect(group).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'Student Name' })).not.toBeInTheDocument()
  })

  it('remembers the shown time', () => {
    renderChart()
    fireEvent.change(screen.getByRole('slider', { name: 'Start of the timeline' }), {
      target: { value: String(now - 50 * DAY) },
    })
    const stored = JSON.parse(localStorage.getItem('gantt-chart-range-test') ?? '[]')
    expect(Math.abs(stored[0] - (now - 50 * DAY))).toBeLessThanOrEqual(DAY)
  })
})
