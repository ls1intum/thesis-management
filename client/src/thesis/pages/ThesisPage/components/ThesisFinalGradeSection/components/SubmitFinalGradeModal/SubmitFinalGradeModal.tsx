import { useEffect } from 'react'
import { Button, Message } from '@tumaet/ui-react'
import { useForm } from '@/core/hooks/form'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { TextField } from '@/core/ui/TextField'
import { RichTextField } from '@/core/ui/rich-text/RichTextField'
import ThesisVisibilitySelect from '@/thesis/pages/ThesisPage/components/ThesisVisibilitySelect/ThesisVisibilitySelect'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis, IThesisGradeResult } from '@/thesis/requests/responses/thesis'
import { calculateGradeFromComponents, deviatesFromCalculatedGrade } from '@/thesis/utils/grade'

interface ISubmitFinalGradeModalProps {
  opened: boolean
  onClose: () => void
}

const MAX_GRADE_LENGTH = 10

const valuesOf = (thesis: IThesis) => ({
  finalGrade: thesis.grade?.finalGrade ?? '',
  feedback: thesis.grade?.feedback ?? '',
  visibility: thesis.visibility,
})

/** Dialog to give or change the final grade. What is typed stays when the dialog is closed. */
const SubmitFinalGradeModal = ({ opened, onClose }: ISubmitFinalGradeModalProps) => {
  const { thesis } = useLoadedThesisContext()

  const form = useForm({
    initialValues: valuesOf(thesis),
    validate: (values) => ({
      finalGrade: values.finalGrade ? undefined : 'Enter the final grade.',
    }),
  })
  const { reset, values } = form
  const { finalGrade, feedback, visibility } = values

  useEffect(() => reset(valuesOf(thesis)), [thesis, reset])

  const gradeComponents = thesis.assessment?.gradeComponents ?? []
  const calculatedGrade =
    gradeComponents.length > 0 ? calculateGradeFromComponents(gradeComponents) : null

  const [submitting, onGradeSubmit] = useThesisUpdateAction(async () => {
    const response = await doRequest<IThesisGradeResult>(`/v2/theses/${thesis.thesisId}/grade`, {
      method: 'POST',
      requiresAuth: true,
      data: { finalGrade, finalFeedback: feedback, visibility },
    })

    if (response.ok) {
      onClose()

      // The response only carries what the grade changed
      return {
        ...thesis,
        state: response.data.state,
        visibility: response.data.visibility,
        grade: response.data.grade ?? null,
        states: response.data.states ?? [],
      }
    } else {
      throw new ApiError(response)
    }
  }, 'Final Grade submitted successfully')

  return (
    <Modal
      title={thesis.grade ? 'Edit final grade' : 'Add final grade'}
      opened={opened}
      onClose={onClose}
      size='medium'
      busy={submitting}
      closeOnOutsideClick={false}
    >
      <ModalBody
        onSubmit={form.onSubmit(onGradeSubmit)}
        actions={
          <>
            <Button severity='secondary' variant='outlined' disabled={submitting} onClick={onClose}>
              Cancel
            </Button>
            <Button type='submit' loading={submitting}>
              Submit grade
            </Button>
          </>
        }
      >
        <TextField
          label='Final grade'
          required
          maxLength={MAX_GRADE_LENGTH}
          hint={
            calculatedGrade === null
              ? undefined
              : `The grade calculated from the assessment is ${calculatedGrade.toFixed(1)}.`
          }
          {...form.field('finalGrade')}
        />
        {deviatesFromCalculatedGrade(finalGrade, calculatedGrade) && (
          <Message severity='warn'>
            The final grade ({finalGrade}) is more than 0.3 away from the calculated grade (
            {calculatedGrade?.toFixed(1)}).
          </Message>
        )}
        <RichTextField
          label='Feedback'
          hint='The student sees it on this page and in the email about the grade.'
          {...form.field('feedback')}
        />
        <ThesisVisibilitySelect label='Visibility of the thesis' {...form.field('visibility')} />
      </ModalBody>
    </Modal>
  )
}

export default SubmitFinalGradeModal
