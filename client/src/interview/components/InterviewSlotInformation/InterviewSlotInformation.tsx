import { CalendarBlankIcon, ClockIcon, MapPinIcon, WebcamIcon } from '@phosphor-icons/react'
import { Stack } from '@/core/ui/Stack'
import { formatDate, formatTime } from '@/core/utils/format'
import InterviewInfoItem from '@/interview/components/InterviewInfoItem/InterviewInfoItem'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'

interface IInterviewSlotInformationProps {
  slot: IInterviewSlot
}

/** Date, time and place of an interview. */
const InterviewSlotInformation = ({ slot }: IInterviewSlotInformationProps) => (
  <Stack gap='xs'>
    <InterviewInfoItem icon={<CalendarBlankIcon aria-hidden />} text={formatDate(slot.startDate)} />
    <InterviewInfoItem
      icon={<ClockIcon aria-hidden />}
      text={`${formatTime(slot.startDate)} - ${formatTime(slot.endDate)}`}
    />
    {slot.location && <InterviewInfoItem icon={<MapPinIcon aria-hidden />} text={slot.location} />}
    {slot.streamUrl && (
      <InterviewInfoItem
        icon={<WebcamIcon aria-hidden />}
        text='Online meeting'
        link={slot.streamUrl}
      />
    )}
  </Stack>
)

export default InterviewSlotInformation
