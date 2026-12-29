import type { Dispatch, SetStateAction } from 'react'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { Disclosure } from '@/core/ui/Disclosure'
import type { IEditChange } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackEntry'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { describeFeedback } from '@/thesis/utils/feedbackLabels'

interface ISavedFeedbackProps {
  feedback: NonNullable<IThesis['feedback']>
  editChanges: IEditChange[]
  onChange: Dispatch<SetStateAction<IEditChange[]>>
}

/** Changes that were requested before, to tick them or to open them again. */
const SavedFeedback = ({ feedback, editChanges, onChange }: ISavedFeedbackProps) => {
  const isCompleted = ({ feedbackId, completedAt }: ISavedFeedbackProps['feedback'][number]) =>
    editChanges.find((change) => change.feedbackId === feedbackId)?.completed ??
    Boolean(completedAt)

  if (feedback.length === 0) {
    return null
  }

  return (
    <Disclosure
      title='Earlier changes'
      meta={`${feedback.filter(isCompleted).length} of ${feedback.length} addressed`}
      defaultOpen
    >
      {feedback.map((item) => (
        <CheckboxField
          key={item.feedbackId}
          label={describeFeedback(item)}
          checked={isCompleted(item)}
          onChange={(completed) =>
            onChange((prev) => {
              const others = prev.filter((change) => change.feedbackId !== item.feedbackId)
              // Back to what is saved: there is nothing to change any more
              return completed === Boolean(item.completedAt)
                ? others
                : [...others, { feedbackId: item.feedbackId, completed }]
            })
          }
        />
      ))}
    </Disclosure>
  )
}

export default SavedFeedback
