import type { IStudyProgram } from '@/core/organization/requests/responses/organization'
import type { IFieldProps } from '@/core/ui/field-props'
import { SearchSelectField } from '@/core/ui/SearchSelectField'

interface IStudyProgramSelectProps extends IFieldProps {
  studyPrograms: IStudyProgram[]
  placeholder?: string
  value: string | null
  onChange: (studyProgramId: string | null) => void
}

/**
 * Choice of a study program. Deactivated programs are hidden unless they are the currently selected
 * one, so users keep seeing what they already have.
 */
const StudyProgramSelect = ({ studyPrograms, ...field }: IStudyProgramSelectProps) => (
  <SearchSelectField
    {...field}
    options={studyPrograms
      .filter(({ id, active }) => active !== false || id === field.value)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(({ id, name, school }) => ({ value: id, label: name, description: school?.name }))}
  />
)

export default StudyProgramSelect
