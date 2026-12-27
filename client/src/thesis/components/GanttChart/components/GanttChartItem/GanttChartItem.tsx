import type { CSSProperties, ReactNode } from 'react'
import { useState } from 'react'
import {
  Tooltip,
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipTrigger,
} from '@tumaet/ui-react'
import type {
  IGanttChartDataElement,
  IGanttChartEvent,
  IGanttChartPart,
} from '@/thesis/components/GanttChart/context'
import { useGanttChartContext } from '@/thesis/components/GanttChart/context'
import classes from '@/thesis/components/GanttChart/GanttChart.module.css'

/** Moving the mouse over the chart must not open one preview after the other. */
const PREVIEW_DELAY = 150

export type RenderPreview = (
  item: IGanttChartDataElement,
  /** What the mouse points at. */
  part?: IGanttChartPart,
  event?: IGanttChartEvent,
) => ReactNode

interface IGanttChartItemProps {
  item: IGanttChartDataElement
  columnWidths: Array<CSSProperties['width']>
  renderPreview: RenderPreview
  onClick: () => unknown
}

/** Row of the chart. It shows a preview on hover, but not on touch screens. */
export const GanttChartItem = (props: IGanttChartItemProps) => {
  const { item, columnWidths, renderPreview, onClick } = props

  const { getTimelineLeftPosition, getTimelineWidth, isVisible } = useGanttChartContext()
  const [part, setPart] = useState<IGanttChartPart>()
  const [event, setEvent] = useState<IGanttChartEvent>()

  return (
    <Tooltip trackCursorAxis='x' disableHoverablePopup>
      <TooltipTrigger
        delay={PREVIEW_DELAY}
        render={<button type='button' className={classes.item} onClick={onClick} />}
      >
        {columnWidths.map((width, index) => (
          // The columns are always the same
          // eslint-disable-next-line react/no-array-index-key
          <span key={index} className={classes.dataColumn} style={{ width }}>
            {item.columns[index]}
          </span>
        ))}
        <span className={classes.timelineColumn}>
          {item.timeline
            .filter(({ startDate, endDate }) => isVisible([startDate.getTime(), endDate.getTime()]))
            .map((timelinePart) => {
              const { id, startDate, endDate, color } = timelinePart
              return (
                <span
                  key={`${id}-${startDate.getTime()}`}
                  data-part={id}
                  className={classes.timelinePart}
                  onMouseEnter={() => setPart(timelinePart)}
                  onMouseLeave={() => setPart(undefined)}
                  style={{
                    left: getTimelineLeftPosition(startDate.getTime()),
                    width: getTimelineWidth([startDate.getTime(), endDate.getTime()]),
                    backgroundColor: color,
                  }}
                />
              )
            })}
          {item.events
            .filter(({ time }) => isVisible([time.getTime(), time.getTime()]))
            .map((timelineEvent) => (
              <span
                key={timelineEvent.id}
                className={classes.timelineEvent}
                onMouseEnter={() => setEvent(timelineEvent)}
                onMouseLeave={() => setEvent(undefined)}
                style={{ left: getTimelineLeftPosition(timelineEvent.time.getTime()) }}
              >
                {timelineEvent.icon}
              </span>
            ))}
        </span>
      </TooltipTrigger>
      <TooltipPortal>
        <TooltipPositioner side='bottom'>
          <TooltipPopup variant='list'>{renderPreview(item, part, event)}</TooltipPopup>
        </TooltipPositioner>
      </TooltipPortal>
    </Tooltip>
  )
}
