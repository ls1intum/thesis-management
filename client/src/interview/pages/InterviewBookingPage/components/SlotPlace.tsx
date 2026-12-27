import { normalizeUrl } from '@/core/utils/format'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'

/** Where an interview takes place: in a room, online or both. */
export const SlotPlace = ({ slot }: { slot: IInterviewSlot }) => {
  if (!slot.location && !slot.streamUrl) {
    return 'Not specified yet'
  }

  return (
    <>
      {slot.location}
      {slot.location && slot.streamUrl && ', '}
      {slot.streamUrl && (
        <a href={normalizeUrl(slot.streamUrl)} target='_blank' rel='noopener noreferrer'>
          Online meeting
        </a>
      )}
    </>
  )
}
