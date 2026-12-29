import { useEffect, useState } from 'react'
import { Button, Message } from '@tumaet/ui-react'
import type { IResearchGroupSettingsGradingScheme } from '@/core/group/requests/responses/researchGroupSettings'
import { useForm, useStoredValues } from '@/core/hooks/form'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { TextField } from '@/core/ui/TextField'
import { RichTextField } from '@/core/ui/rich-text/RichTextField'
import GradeComponentsField from '@/thesis/pages/ThesisPage/components/ThesisAssessmentSection/components/ReplaceAssessmentModal/GradeComponentsField'
import type { IGradeComponent } from '@/thesis/pages/ThesisPage/components/ThesisAssessmentSection/components/ReplaceAssessmentModal/gradeComponents'
import {
  areComponentsValid,
  calculateGrade,
} from '@/thesis/pages/ThesisPage/components/ThesisAssessmentSection/components/ReplaceAssessmentModal/gradeComponents'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { deviatesFromCalculatedGrade } from '@/thesis/utils/grade'

interface IReplaceAssessmentModalProps {
  opened: boolean
  onClose: () => void
}

interface IAssessmentValues {
  summary: string
  positives: string
  negatives: string
  gradeComponents: IGradeComponent[]
  /** `null` as long as it follows the calculated grade. */
  ownSuggestion: string | null
}

const TEXT_LENGTH = 2000
const MAX_GRADE_LENGTH = 10

const valuesOf = (assessment: IThesis['assessment']): IAssessmentValues => {
  const gradeComponents = (assessment?.gradeComponents ?? []).map((component) => ({
    key: component.gradeComponentId,
    name: component.name,
    weight: component.weight,
    isBonus: component.isBonus,
    grade: component.grade,
  }))
  const suggestion = assessment?.gradeSuggestion ?? null

  return {
    summary: assessment?.summary ?? '',
    positives: assessment?.positives ?? '',
    negatives: assessment?.negatives ?? '',
    gradeComponents,
    ownSuggestion: suggestion === calculateGrade(gradeComponents)?.toFixed(1) ? null : suggestion,
  }
}

const getSuggestion = ({ ownSuggestion, gradeComponents }: IAssessmentValues) =>
  ownSuggestion ?? calculateGrade(gradeComponents)?.toFixed(1) ?? ''

/** Dialog to write or change the assessment. What is typed stays when the dialog is closed. */
const ReplaceAssessmentModal = ({ opened, onClose }: IReplaceAssessmentModalProps) => {
  const { thesis } = useLoadedThesisContext()

  const stored = valuesOf(thesis.assessment)
  const [schemeLoaded, setSchemeLoaded] = useState(stored.gradeComponents.length > 0)

  const form = useForm<IAssessmentValues>({
    initialValues: stored,
    validate: (values) => ({
      summary: values.summary ? undefined : 'Enter a summary.',
      positives: values.positives ? undefined : 'Enter the strengths.',
      negatives: values.negatives ? undefined : 'Enter the weaknesses.',
      gradeComponents: areComponentsValid(values.gradeComponents)
        ? undefined
        : 'Complete the grade components.',
      ownSuggestion: getSuggestion(values) ? undefined : 'Enter a grade.',
    }),
  })
  const { reset, setValue, values } = form

  const calculatedGrade = calculateGrade(values.gradeComponents)
  const gradeSuggestion = getSuggestion(values)

  const [submitting, onSave] = useThesisUpdateAction(async () => {
    const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}/assessment`, {
      method: 'POST',
      requiresAuth: true,
      data: {
        summary: values.summary,
        positives: values.positives,
        negatives: values.negatives,
        gradeSuggestion,
        gradeComponents:
          values.gradeComponents.length > 0
            ? values.gradeComponents.map((component, position) => ({
                name: component.name,
                weight: component.weight ?? 0,
                isBonus: component.isBonus,
                grade: component.grade ?? 0,
                position,
              }))
            : undefined,
      },
    })

    if (response.ok) {
      onClose()

      return response.data
    } else {
      throw new ApiError(response)
    }
  }, 'Assessment submitted successfully')

  useStoredValues(stored, (next) => {
    reset(next)
    setSchemeLoaded(next.gradeComponents.length > 0)
  })

  // The research group can define which components a grade has
  useEffect(() => {
    if (opened && !schemeLoaded && thesis.researchGroup?.id) {
      return doRequest<IResearchGroupSettingsGradingScheme>(
        `/v2/research-group-settings/${thesis.researchGroup.id}/grading-scheme`,
        { method: 'GET', requiresAuth: true },
        (response) => {
          if (!response.ok) {
            return
          }
          const components = response.data.components ?? []
          if (components.length > 0) {
            setValue(
              'gradeComponents',
              components.map((component) => ({
                key: crypto.randomUUID(),
                name: component.name,
                weight: component.weight,
                isBonus: component.isBonus,
                grade: null,
              })),
            )
          }
          setSchemeLoaded(true)
        },
      )
    }
  }, [opened, schemeLoaded, thesis.researchGroup?.id, setValue])

  const title = thesis.assessment ? 'Edit assessment' : 'Add assessment'

  return (
    <Modal
      title={title}
      opened={opened}
      onClose={onClose}
      size='medium'
      busy={submitting}
      closeOnOutsideClick={false}
    >
      <ModalBody
        onSubmit={form.onSubmit(onSave)}
        actions={
          <>
            <Button severity='secondary' variant='outlined' disabled={submitting} onClick={onClose}>
              Cancel
            </Button>
            <Button type='submit' loading={submitting}>
              Submit assessment
            </Button>
          </>
        }
      >
        <p>The student does not see the assessment.</p>
        <RichTextField
          label='Summary'
          required
          maxLength={TEXT_LENGTH}
          {...form.field('summary')}
        />
        <RichTextField
          label='Strengths'
          required
          maxLength={TEXT_LENGTH}
          {...form.field('positives')}
        />
        <RichTextField
          label='Weaknesses'
          required
          maxLength={TEXT_LENGTH}
          {...form.field('negatives')}
        />
        <GradeComponentsField
          value={values.gradeComponents}
          onChange={(components) => setValue('gradeComponents', components)}
          showsErrors={form.field('gradeComponents').error !== undefined}
        />
        <TextField
          label='Grade suggestion'
          required
          maxLength={MAX_GRADE_LENGTH}
          hint={
            calculatedGrade === null
              ? 'The examiner decides on the final grade.'
              : `The grade calculated from the components is ${calculatedGrade.toFixed(1)}. The examiner decides on the final grade.`
          }
          {...form.field('ownSuggestion')}
          value={gradeSuggestion}
        />
        {deviatesFromCalculatedGrade(gradeSuggestion, calculatedGrade) && (
          <Message severity='warn'>
            The suggested grade ({gradeSuggestion}) is more than 0.3 away from the calculated grade
            ({calculatedGrade?.toFixed(1)}).
          </Message>
        )}
      </ModalBody>
    </Modal>
  )
}

export default ReplaceAssessmentModal
