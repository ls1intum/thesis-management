import { formatWeekday } from '@/core/utils/date'
import { formatTime } from '@/core/utils/format'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'

/** Such as "Monday, 28 December 2026". */
export const formatSlotDay = ({ startDate }: IInterviewSlot) =>
  `${formatWeekday(startDate)}, ${startDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`

/** Such as "10:00 – 10:45". */
export const formatSlotTime = ({ startDate, endDate }: IInterviewSlot) =>
  `${formatTime(startDate)} – ${formatTime(endDate)}`

/** Such as "45 min". */
export const formatSlotLength = ({ startDate, endDate }: IInterviewSlot) =>
  `${Math.round((endDate.getTime() - startDate.getTime()) / 60_000)} min`
