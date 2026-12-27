import { Button } from '@tumaet/ui-react'
import { ApplicationState } from '@/core/application/requests/responses/application'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { Row } from '@/core/ui/Row'
import type { IApplicationInterviewProcess } from '@/interview/requests/responses/interview'
import classes from './SelectApplicantsList.module.css'

interface ISelectApplicantsListProps {
  possibleInterviewApplicants: IApplicationInterviewProcess[]
  /** Ids of the applications. */
  selectedApplicants: string[]
  setSelectedApplicants: (applicationIds: string[]) => void
}

// The server refuses the whole request if one of the applicants is being interviewed already
const isAvailable = ({ state }: IApplicationInterviewProcess) =>
  state !== ApplicationState.INTERVIEWING

/** Checkbox for every applicant who could be interviewed. */
const SelectApplicantsList = (props: ISelectApplicantsListProps) => {
  const { possibleInterviewApplicants, selectedApplicants, setSelectedApplicants } = props

  const available = possibleInterviewApplicants.filter(isAvailable)
  const allSelected = selectedApplicants.length === available.length

  return (
    <div>
      <Row spread>
        <span role='status'>{selectedApplicants.length} selected</span>
        {available.length > 0 && (
          <Button
            size='small'
            variant='text'
            onClick={() =>
              setSelectedApplicants(
                allSelected ? [] : available.map(({ applicationId }) => applicationId),
              )
            }
          >
            {allSelected ? 'Deselect all' : 'Select all'}
          </Button>
        )}
      </Row>
      <div className={classes.list}>
        {possibleInterviewApplicants.map((applicant) => (
          <CheckboxField
            key={applicant.applicationId}
            label={applicant.applicantName}
            hint={isAvailable(applicant) ? undefined : 'Is already being interviewed'}
            disabled={!isAvailable(applicant)}
            checked={selectedApplicants.includes(applicant.applicationId)}
            onChange={(checked) =>
              setSelectedApplicants(
                checked
                  ? [...selectedApplicants, applicant.applicationId]
                  : selectedApplicants.filter((id) => id !== applicant.applicationId),
              )
            }
          />
        ))}
      </div>
    </div>
  )
}

export default SelectApplicantsList
