import classes from '@/thesis/components/GanttChart/GanttChart.module.css'
import { arrayUnique } from '@/core/utils/array'
import type { ReactNode, CSSProperties } from 'react'
import { useMemo, useState, useEffect } from 'react'
import { CaretDownIcon, CaretUpIcon } from '@phosphor-icons/react'
import type {
  DateRange,
  IGanttChartContext,
  IGanttChartDataElement,
} from '@/thesis/components/GanttChart/context'
import { GanttChartContext } from '@/thesis/components/GanttChart/context'
import type { RenderPreview } from '@/thesis/components/GanttChart/components/GanttChartItem/GanttChartItem'
import { GanttChartItem } from '@/thesis/components/GanttChart/components/GanttChartItem/GanttChartItem'
import GanttChartRangeSlider from '@/thesis/components/GanttChart/components/GanttChartRangeSlider/GanttChartRangeSlider'
import GanttChartZoomContainer from '@/thesis/components/GanttChart/components/GanttChartZoomContainer/GanttChartZoomContainer'
import GanttChartTicks from '@/thesis/components/GanttChart/components/GanttChartTicks/GanttChartTicks'

interface IGanttChartProps {
  columns: Array<{ label: string; width: CSSProperties['width'] }>
  data: IGanttChartDataElement[]
  renderPreview: RenderPreview
  onItemClick: (item: IGanttChartDataElement) => unknown
  minRange?: DateRange
  initialRangeDuration?: number
  rangeStorageKey?: string
}

const GanttChart = (props: IGanttChartProps) => {
  const {
    columns,
    data,
    renderPreview,
    onItemClick,
    minRange,
    initialRangeDuration = 3600 * 24 * 30 * 3 * 1000,
    rangeStorageKey,
  } = props

  const storedRangeKey = rangeStorageKey ? `gantt-chart-range-${rangeStorageKey}` : undefined
  const rawStoredRange = storedRangeKey ? localStorage.getItem(storedRangeKey) : null
  const storedRange = useMemo<DateRange | undefined>(() => {
    if (!storedRangeKey || rawStoredRange === null) {
      return undefined
    }

    try {
      return JSON.parse(rawStoredRange)
    } catch {
      return undefined
    }
  }, [storedRangeKey, rawStoredRange])

  const [range, setRange] = useState<DateRange | undefined>(storedRange)
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([])

  useEffect(() => {
    if (storedRangeKey && range) {
      localStorage.setItem(storedRangeKey, JSON.stringify(range))
    }
  }, [range, storedRangeKey])

  const groups: Array<{ groupId: string; groupNode: ReactNode }> = arrayUnique(
    data.map((row) => ({
      groupId: row.groupId,
      groupNode: row.groupNode,
    })),
    (a, b) => a.groupId === b.groupId,
  )

  const currentTime = useMemo(() => Date.now(), [])

  const rangeKey = range?.join(',')
  const minRangeKey = minRange?.join(',')

  const contextValue = useMemo<IGanttChartContext>(() => {
    // Calculate total range based on the provided data
    const totalRange: DateRange = [
      Math.min(
        ...data.map((item) =>
          Math.min(
            ...item.timeline.map((timelineItem) => timelineItem.startDate.getTime()),
            ...item.events.map((timelineEvent) => timelineEvent.time.getTime()),
          ),
        ),
        ...(minRange ? [minRange[0]] : []),
      ),
      Math.max(
        ...data.map((item) =>
          Math.max(
            ...item.timeline.map((timelineItem) => timelineItem.endDate.getTime()),
            ...item.events.map((timelineEvent) => timelineEvent.time.getTime()),
          ),
        ),
        ...(minRange ? [minRange[1]] : []),
      ),
    ]

    // Default filtered range to currentTime if there are elements larger than current Time
    const initialEndTime = Math.min(currentTime, totalRange[1])
    const filteredRange: DateRange = [
      Math.max(totalRange[0], range?.[0] ?? initialEndTime - initialRangeDuration),
      Math.min(totalRange[1], range?.[1] ?? initialEndTime),
    ]
    const filteredRangeDuration = filteredRange[1] - filteredRange[0]

    const getTimelineLeftPosition = (startTime: number) => {
      return `${Math.max((100 * (startTime - filteredRange[0])) / filteredRangeDuration, 0)}%`
    }

    const getTimelineWidth = (timelineRange: DateRange) => {
      return `${
        (100 *
          (Math.min(timelineRange[1], filteredRange[1]) -
            Math.max(timelineRange[0], filteredRange[0]))) /
        filteredRangeDuration
      }%`
    }

    const isVisible = (timelineRange: DateRange) => {
      const [rangeStart, rangeEnd] = timelineRange
      const [visibleStart, visibleEnd] = filteredRange

      return rangeEnd >= visibleStart && rangeStart <= visibleEnd
    }

    return {
      data,
      currentTime,
      totalRange,
      filteredRange,
      setRange,
      getTimelineLeftPosition,
      getTimelineWidth,
      isVisible,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- range/minRange are arrays; joined keys below capture changes deterministically
  }, [data, currentTime, rangeKey, minRangeKey, initialRangeDuration])

  const { getTimelineLeftPosition, isVisible } = contextValue

  if (data.length === 0) {
    return null
  }

  return (
    <GanttChartContext value={contextValue}>
      <GanttChartRangeSlider />
      <div className={classes.scroller}>
        <div className={classes.chart}>
          <div className={classes.headers}>
            {columns.map(({ label, width }) => (
              <div key={label} className={classes.dataHeader} style={{ width }}>
                {label}
              </div>
            ))}
            <GanttChartTicks />
          </div>
          <GanttChartZoomContainer>
            <div className={classes.contentBackground}>
              {columns.map(({ label, width }) => (
                <div key={label} className={classes.columnBackground} style={{ width }} />
              ))}
              <div className={classes.timelineBackground}>
                {isVisible([currentTime, currentTime]) && (
                  <div
                    className={classes.nowDivider}
                    style={{ left: getTimelineLeftPosition(currentTime) }}
                  />
                )}
              </div>
            </div>

            {groups.map(({ groupId, groupNode }) => {
              const isCollapsed = collapsedGroups.includes(groupId)
              return (
                <div key={groupId} className={classes.group}>
                  <button
                    type='button'
                    className={classes.groupButton}
                    aria-expanded={!isCollapsed}
                    onClick={() =>
                      setCollapsedGroups((prev) =>
                        isCollapsed ? prev.filter((x) => x !== groupId) : [...prev, groupId],
                      )
                    }
                  >
                    {groupNode}
                    {isCollapsed ? <CaretDownIcon /> : <CaretUpIcon />}
                  </button>
                  {!isCollapsed &&
                    data
                      .filter((item) => item.groupId === groupId)
                      .map((item) => (
                        <GanttChartItem
                          key={item.id}
                          item={item}
                          columnWidths={columns.map(({ width }) => width)}
                          renderPreview={renderPreview}
                          onClick={() => onItemClick(item)}
                        />
                      ))}
                </div>
              )
            })}
          </GanttChartZoomContainer>
        </div>
      </div>
    </GanttChartContext>
  )
}

export default GanttChart
