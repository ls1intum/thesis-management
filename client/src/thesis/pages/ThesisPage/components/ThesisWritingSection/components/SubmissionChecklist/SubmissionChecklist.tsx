import type { ReactNode } from 'react'
import { useId } from 'react'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import { Section } from '@/core/ui/Section'
import FileItem from '@/thesis/pages/ThesisPage/components/ThesisWritingSection/components/SubmissionChecklist/FileItem'
import type { IThesisFile } from '@/thesis/pages/ThesisPage/components/ThesisWritingSection/thesisFiles'
import { getSubmissionProblem } from '@/thesis/pages/ThesisPage/components/ThesisWritingSection/thesisFiles'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import classes from './SubmissionChecklist.module.css'

interface ISubmissionChecklistProps {
  thesis: IThesis
  files: IThesisFile[]
  /** Not given if the user must not upload files. */
  onUpload?: (type: string, file: File) => unknown
  /** Not given if the user must not submit the thesis. */
  onSubmit?: () => unknown
  submitting: boolean
  submitVariant?: 'outlined'
  /** Shown again before the submission. */
  reminder: ReactNode
  /** Shown below the files, such as their history. */
  children?: ReactNode
}

/** Files of the thesis: which ones are there, which are missing, and the final submission. */
const SubmissionChecklist = (props: ISubmissionChecklistProps) => {
  const { thesis, files, onUpload, onSubmit, submitting, submitVariant, reminder } = props

  const noteId = useId()

  const isWriting = thesis.state === ThesisState.WRITING
  const required = files.filter((file) => file.required)
  const uploadedCount = required.filter((file) => file.versions.length > 0).length
  const problem = getSubmissionProblem(files)

  return (
    <Section
      title={isWriting ? 'Before the final submission' : 'Files'}
      flush
      actions={
        isWriting && (
          <span className={classes.state}>
            {uploadedCount} of {required.length} required files uploaded
          </span>
        )
      }
    >
      <ul className={classes.list}>
        {files.map((file) => (
          <FileItem key={file.type} thesis={thesis} file={file} onUpload={onUpload} />
        ))}
      </ul>
      {onSubmit && (
        <div className={classes.submission}>
          <p id={noteId} className={classes.state}>
            {problem ??
              'All required files are uploaded. After the submission, only supervisors can change them.'}
          </p>
          <ConfirmationButton
            variant={submitVariant}
            confirmationTitle='Mark the submission as final?'
            confirmationText='After the submission, only supervisors can change the files.'
            confirmationAdditionalInformation={reminder}
            onClick={onSubmit}
            disabled={problem !== undefined}
            loading={submitting}
            aria-describedby={noteId}
          >
            Mark as final
          </ConfirmationButton>
        </div>
      )}
      {props.children && <div className={classes.more}>{props.children}</div>}
    </Section>
  )
}

export default SubmissionChecklist
