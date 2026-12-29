import type { IStudyProgram } from '@/core/organization/requests/responses/organization'
import type { IFieldProps } from '@/core/ui/field-props'
import { SearchSelectField } from '@/core/ui/SearchSelectField'

interface IStudyProgramSelectProps extends IFieldProps {
  studyPrograms: IStudyProgram[]
  /** What is stored. It has a name even while the programs are loading or if they could not be loaded. */
  current?: Pick<IStudyProgram, 'id' | 'name' | 'school'>
  placeholder?: string
  value: string | null
  onChange: (studyProgramId: string | null) => void
}

/**
 * Choice of a study program. Deactivated programs are hidden unless they are the currently selected
 * one, so users keep seeing what they already have.
 */
const StudyProgramSelect = ({ studyPrograms, current, ...field }: IStudyProgramSelectProps) => {
  const offered = studyPrograms.filter(({ id, active }) => active !== false || id === field.value)
  const isMissing = current?.id === field.value && !offered.some(({ id }) => id === current?.id)

  return (
    <SearchSelectField
      {...field}
      options={[...offered, ...(current && isMissing ? [current] : [])]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(({ id, name, school }) => ({ value: id, label: name, description: school?.name }))}
    />
  )
}

export default StudyProgramSelect
