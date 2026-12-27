import type { Dispatch, ReactNode, SetStateAction } from 'react'
import React, { use } from 'react'

export type DateRange = [number, number]

export interface IGanttChartPart {
  id: string
  startDate: Date
  endDate: Date
  color: string
}

export interface IGanttChartEvent {
  id: string
  icon: ReactNode
  time: Date
}

export interface IGanttChartDataElement {
  id: string
  groupId: string
  groupNode: ReactNode
  /** Only inline content, because the whole row is a button. */
  columns: ReactNode[]
  timeline: IGanttChartPart[]
  events: IGanttChartEvent[]
}

export interface IGanttChartContext {
  data: IGanttChartDataElement[]
  currentTime: number
  totalRange: DateRange
  filteredRange: DateRange
  setRange: Dispatch<SetStateAction<DateRange | undefined>>
  isVisible: (range: DateRange) => boolean
  getTimelineLeftPosition: (time: number) => string
  getTimelineWidth: (range: DateRange) => string
}

export const GanttChartContext = React.createContext<IGanttChartContext | undefined>(undefined)

export function useGanttChartContext() {
  const data = use(GanttChartContext)

  if (!data) {
    throw new Error('GanttChartContext not initialized')
  }

  return data
}
