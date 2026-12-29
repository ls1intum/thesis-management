import { useState } from 'react'
import { Button, EmptyState } from '@tumaet/ui-react'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { LabeledText } from '@/core/ui/rich-text/LabeledText'
import SubmitFinalGradeModal from '@/thesis/pages/ThesisPage/components/ThesisFinalGradeSection/components/SubmitFinalGradeModal/SubmitFinalGradeModal'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import { checkMinimumThesisState, isThesisClosed } from '@/thesis/utils/thesis'

/** Panel of the grade. Only examiners can give it and finish the thesis. */
const ThesisFinalGradeSection = () => {
  const { thesis, access } = useLoadedThesisContext()

  const [isEditing, setIsEditing] = useState(false)

  const [submitting, onThesisComplete] = useThesisUpdateAction(async () => {
    const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}/complete`, {
      method: 'POST',
      requiresAuth: true,
    })

    if (response.ok) {
      return response.data
    } else {
      throw new ApiError(response)
    }
  }, 'Thesis successfully marked as finished')

  if (!checkMinimumThesisState(thesis, ThesisState.ASSESSED)) {
    return null
  }

  if (!access.student) {
    return null
  }

  return (
    <Stack>
      <Section
        title='Final grade'
        actions={
          <>
            {access.examiner && !isThesisClosed(thesis) && (
              <Button
                variant={thesis.grade ? 'outlined' : undefined}
                severity={thesis.grade ? 'secondary' : undefined}
                onClick={() => setIsEditing(true)}
              >
                {thesis.grade ? 'Edit final grade' : 'Add final grade'}
              </Button>
            )}
            {access.examiner && thesis.state === ThesisState.GRADED && (
              <Button onClick={onThesisComplete} loading={submitting}>
                Mark thesis as finished
              </Button>
            )}
          </>
        }
      >
        {thesis.grade ? (
          <Stack>
            <LabeledItem label='Grade' value={thesis.grade.finalGrade} />
            {thesis.grade.feedback && (
              <LabeledText label='Feedback' value={thesis.grade.feedback} />
            )}
          </Stack>
        ) : (
          <EmptyState
            headingLevel={3}
            title='No grade added yet'
            description='The examiner gives the final grade after the assessment.'
          />
        )}
      </Section>
      <SubmitFinalGradeModal opened={isEditing} onClose={() => setIsEditing(false)} />
    </Stack>
  )
}

export default ThesisFinalGradeSection
