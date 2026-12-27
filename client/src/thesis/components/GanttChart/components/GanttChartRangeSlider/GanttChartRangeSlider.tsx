import { Slider } from '@tumaet/ui-react'
import { formatDate } from '@/core/utils/format'
import type { DateRange } from '@/thesis/components/GanttChart/context'
import { useGanttChartContext } from '@/thesis/components/GanttChart/context'
import classes from '@/thesis/components/GanttChart/GanttChart.module.css'

const DAY = 24 * 3600 * 1000

const toDate = (time: number) => formatDate(new Date(time))

/** Choice of the time that the chart shows. */
const GanttChartRangeSlider = () => {
  const { totalRange, filteredRange, setRange } = useGanttChartContext()

  return (
    <div className={classes.range}>
      <span>
        {toDate(filteredRange[0])} to {toDate(filteredRange[1])}
      </span>
      <Slider<DateRange>
        className={classes.rangeSlider}
        thumbLabels={['Start of the timeline', 'End of the timeline']}
        formatValue={toDate}
        min={totalRange[0]}
        max={totalRange[1]}
        step={DAY}
        value={filteredRange}
        onValueChange={(range) => setRange(range)}
      />
    </div>
  )
}

export default GanttChartRangeSlider
