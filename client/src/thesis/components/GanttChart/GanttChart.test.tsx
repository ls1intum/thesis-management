import { describe, expect, it, vi } from 'vitest'
import { fireEvent, renderWithProviders, screen } from '@/../test/render'
import GanttChart from '@/thesis/components/GanttChart/GanttChart'
import type { IGanttChartDataElement } from '@/thesis/components/GanttChart/context'

const now = Date.now()

const item: IGanttChartDataElement = {
  id: 'thesis-1',
  groupId: 'group-1',
  groupNode: 'Group',
  columns: ['Student Name'],
  timeline: [
    { id: 'WRITING', startDate: new Date(now - 86_400_000), endDate: new Date(now), color: 'blue' },
  ],
  events: [],
}

const renderChart = (onItemClick = vi.fn()) => {
  renderWithProviders(
    <GanttChart
      columns={[{ label: 'Student', width: '10rem' }]}
      data={[item]}
      itemPopover={() => 'Popover preview'}
      onItemClick={onItemClick}
    />,
  )
  return onItemClick
}

const getRow = () => {
  const row = screen.getByText('Student Name').parentElement
  if (!row) {
    throw new Error('Gantt chart row not found')
  }
  return row
}

describe('GanttChart item popover', () => {
  it('opens on mouse hover and closes when the pointer leaves', () => {
    renderChart()
    const row = getRow()

    fireEvent.pointerEnter(row, { pointerType: 'mouse' })
    expect(screen.getByText('Popover preview')).toBeInTheDocument()

    fireEvent.pointerLeave(row, { pointerType: 'mouse' })
    expect(screen.queryByText('Popover preview')).not.toBeInTheDocument()
  })

  it('does not open on a touch tap, which only emulates hover', () => {
    const onItemClick = renderChart()
    const row = getRow()

    fireEvent.pointerEnter(row, { pointerType: 'touch' })
    fireEvent.mouseEnter(row)
    fireEvent.click(row)

    expect(onItemClick).toHaveBeenCalledWith(item)
    expect(screen.queryByText('Popover preview')).not.toBeInTheDocument()
  })

  it('closes when the item is clicked, so it cannot cover the opened preview', () => {
    const onItemClick = renderChart()
    const row = getRow()

    fireEvent.pointerEnter(row, { pointerType: 'mouse' })
    expect(screen.getByText('Popover preview')).toBeInTheDocument()

    fireEvent.click(row)
    expect(onItemClick).toHaveBeenCalledWith(item)
    expect(screen.queryByText('Popover preview')).not.toBeInTheDocument()
  })
})
