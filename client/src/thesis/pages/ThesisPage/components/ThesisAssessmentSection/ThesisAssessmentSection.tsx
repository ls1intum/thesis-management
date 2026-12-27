import { useState } from 'react'
import { Button, EmptyState, Tag } from '@tumaet/ui-react'
import { AuthenticatedFileDownloadButton } from '@/core/components/AuthenticatedFileDownloadButton/AuthenticatedFileDownloadButton'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { ListTable } from '@/core/ui/ListTable'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { LabeledText } from '@/core/ui/rich-text/LabeledText'
import uiClasses from '@/core/ui/ui.module.css'
import { formatThesisFilename } from '@/core/utils/format'
import ReplaceAssessmentModal from '@/thesis/pages/ThesisPage/components/ThesisAssessmentSection/components/ReplaceAssessmentModal/ReplaceAssessmentModal'
import { useLoadedThesisContext } from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import { calculateGradeFromComponents } from '@/thesis/utils/grade'
import { checkMinimumThesisState, isThesisClosed } from '@/thesis/utils/thesis'

/** Panel of the assessment, which students do not see. */
const ThesisAssessmentSection = () => {
  const { thesis, access } = useLoadedThesisContext()

  const [isEditing, setIsEditing] = useState(false)

  if (!access.supervisor || !checkMinimumThesisState(thesis, ThesisState.SUBMITTED)) {
    return null
  }

  const { assessment } = thesis
  const canEdit = !isThesisClosed(thesis)

  return (
    <Stack>
      <Section
        title='Assessment'
        actions={
          <>
            <Tag size='sm'>Not visible to the student</Tag>
            {assessment && canEdit && (
              <Button variant='outlined' severity='secondary' onClick={() => setIsEditing(true)}>
                Edit assessment
              </Button>
            )}
          </>
        }
      >
        {assessment ? (
          <Assessment thesis={thesis} assessment={assessment} />
        ) : (
          <EmptyState
            headingLevel={3}
            title='No assessment added yet'
            description='It consists of a summary, strengths, weaknesses and a suggested grade. The examiner sees it before giving the final grade.'
            actions={canEdit && <Button onClick={() => setIsEditing(true)}>Add assessment</Button>}
          />
        )}
      </Section>
      <ReplaceAssessmentModal opened={isEditing} onClose={() => setIsEditing(false)} />
    </Stack>
  )
}

interface IAssessmentProps {
  thesis: IThesis
  assessment: NonNullable<IThesis['assessment']>
}

const Assessment = ({ thesis, assessment }: IAssessmentProps) => {
  const gradeComponents = assessment.gradeComponents ?? []
  const calculatedGrade =
    gradeComponents.length > 0
      ? calculateGradeFromComponents(gradeComponents).toFixed(1)
      : undefined

  return (
    <Stack>
      <LabeledText label='Summary' value={assessment.summary} />
      <LabeledText label='Strengths' value={assessment.positives} />
      <LabeledText label='Weaknesses' value={assessment.negatives} />
      {gradeComponents.length > 0 && (
        <ListTable
          label='Grade components'
          rows={gradeComponents}
          rowKey={(component) => component.gradeComponentId}
          columns={[
            { key: 'name', title: 'Grade component', render: ({ name }) => name },
            {
              key: 'weight',
              title: 'Weight',
              nowrap: true,
              render: ({ isBonus, weight }) =>
                isBonus ? (
                  <Tag size='sm' severity='info'>
                    Bonus
                  </Tag>
                ) : (
                  `${weight ?? 0} %`
                ),
            },
            {
              key: 'grade',
              title: 'Grade',
              nowrap: true,
              render: ({ grade }) => (grade ?? 0).toFixed(1),
            },
          ]}
        />
      )}
      <div className={uiClasses.fields}>
        {calculatedGrade && <LabeledItem label='Calculated grade' value={calculatedGrade} />}
        <LabeledItem label='Grade suggestion' value={assessment.gradeSuggestion} />
      </div>
      <div>
        <AuthenticatedFileDownloadButton
          url={`/v2/theses/${thesis.thesisId}/assessment${calculatedGrade ? `?calculatedGrade=${calculatedGrade}` : ''}`}
          filename={formatThesisFilename(thesis, 'Assessment', 'assessment.pdf', 0)}
          severity='secondary'
          variant='outlined'
        >
          Download as PDF
        </AuthenticatedFileDownloadButton>
      </div>
    </Stack>
  )
}

export default ThesisAssessmentSection
