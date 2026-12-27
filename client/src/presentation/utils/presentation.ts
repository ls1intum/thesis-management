import type { RefObject } from 'react'
import type {
  IPublishedPresentation,
  IThesisPresentation,
} from '@/thesis/requests/responses/thesis'
import { isThesisPresentation } from '@/thesis/requests/responses/thesis'
import { formatDate } from '@/core/utils/format'

export type Presentation = IThesisPresentation | IPublishedPresentation

/** What the dialogs about one presentation have in common. */
export interface IPresentationDialogProps {
  presentation: Presentation
  opened: boolean
  onClose: () => void
  /** Called after the change was saved. */
  onChange?: () => void
  /** Gets the focus when the dialog closes, because the menu that opened it is gone. */
  finalFocus?: RefObject<HTMLElement | null>
}

/**
 * What the server allows: a draft can be changed by everybody who works on the thesis, a scheduled
 * presentation only by its supervisors and examiners.
 */
export const presentationActions = (
  presentation: Presentation,
  access: { supervisor: boolean; student: boolean },
  userId: string | undefined,
) => {
  const isDraft = presentation.state === 'DRAFTED'
  // Neither the note nor the author is part of a published presentation
  const own = isThesisPresentation(presentation) ? presentation : undefined
  const isAuthor = userId !== undefined && own?.createdBy?.userId === userId

  return {
    canSchedule: isDraft && access.supervisor,
    canEdit: access.supervisor || (isDraft && access.student),
    canDelete: access.supervisor || (isDraft && isAuthor),
    canWriteNote: !isDraft && access.student && own !== undefined,
  }
}

/** Who gets an email when a presentation changes. Nobody does before it is scheduled and after it took place. */
export const informedPeople = (state: string, visibility: string, date: Date | null) => {
  if (state !== 'SCHEDULED' || !date || date < new Date()) {
    return undefined
  }
  return visibility === 'PUBLIC' ? 'The students and everyone who was invited' : 'The students'
}

/** Presentations by their day, such as 2026-12-27. Days and presentations are in the order of time. */
export const groupByDay = <P extends Presentation>(presentations: readonly P[]) => {
  const days = new Map<string, P[]>()
  const sorted = [...presentations].sort(
    (a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt),
  )
  for (const presentation of sorted) {
    const day = formatDate(presentation.scheduledAt)
    days.set(day, [...(days.get(day) ?? []), presentation])
  }
  return days
}
