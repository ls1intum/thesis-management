import { GLOBAL_CONFIG } from '@/core/config/global'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { useOrganization } from '@/core/organization/hooks/useOrganization'
import type { IOption } from '@/core/ui/SelectField'
import { SearchSelectField } from '@/core/ui/SearchSelectField'
import { TextareaField } from '@/core/ui/TextareaField'
import { TextField } from '@/core/ui/TextField'
import uiClasses from '@/core/ui/ui.module.css'
import KeycloakUserAutocomplete from '@/core/user/components/KeycloakUserAutocomplete.tsx/KeycloakUserAutocomplete'
import type { useResearchGroupForm } from './useResearchGroupForm'
import { MAX_DESCRIPTION_LENGTH } from './useResearchGroupForm'

interface IResearchGroupFieldsProps {
  form: ReturnType<typeof useResearchGroupForm>
  /** The group that is changed. */
  group?: Partial<IResearchGroup>
}

/** Adds the current value of the group, which has to stay visible while the options load or when it is not one of them. */
const withCurrent = (options: IOption[], current: IOption | undefined) =>
  current && !options.some((option) => option.value === current.value)
    ? [...options, current]
    : options

/** Fields for the data of a research group. */
export const ResearchGroupFields = ({ form, group }: IResearchGroupFieldsProps) => {
  const { schools } = useOrganization()
  const { schoolId, departmentId, description } = form.values

  const campusOptions = withCurrent(
    Object.values(GLOBAL_CONFIG.research_groups_location).map((campus) => ({
      value: campus,
      label: campus,
    })),
    group?.campus ? { value: group.campus, label: group.campus } : undefined,
  )

  // Inactive schools and departments are only offered as long as the group belongs to them
  const schoolOptions = withCurrent(
    schools
      .filter((school) => school.active !== false || school.id === schoolId)
      .map((school) => ({ value: school.id, label: `${school.name} (${school.abbreviation})` })),
    group?.school && {
      value: group.school.id,
      label: `${group.school.name} (${group.school.abbreviation})`,
    },
  )

  const departments = schools.find((school) => school.id === schoolId)?.departments ?? []
  const departmentOptions = withCurrent(
    departments
      .filter((department) => department.active !== false || department.id === departmentId)
      .map((department) => ({ value: department.id, label: department.name })),
    group?.department && group.department.schoolId === schoolId
      ? { value: group.department.id, label: group.department.name }
      : undefined,
  )

  return (
    <>
      <div className={uiClasses.fields}>
        <TextField label='Name' required {...form.field('name')} />
        <TextField label='Abbreviation' required {...form.field('abbreviation')} />
      </div>
      <KeycloakUserAutocomplete
        label='Group head'
        required
        researchGroupId={group?.id}
        hint={
          group
            ? 'A member of the group or somebody without a group. Somebody else as head becomes an examiner and group admin. The previous head leaves the group and loses all roles in it.'
            : 'Becomes an examiner and group admin of the new group.'
        }
        {...form.field('head')}
      />
      <div className={uiClasses.fields}>
        <SearchSelectField
          label='Campus'
          placeholder='Choose a campus'
          options={campusOptions}
          {...form.field('campus')}
        />
        <SearchSelectField
          label='School'
          placeholder='Choose a school'
          options={schoolOptions}
          {...form.field('schoolId')}
          // A department only exists within its school
          onChange={(next) => form.setValues({ schoolId: next, departmentId: null })}
        />
        <SearchSelectField
          label='Department'
          placeholder={schoolId ? 'Choose a department' : 'Choose a school first'}
          options={departmentOptions}
          disabled={!schoolId}
          {...form.field('departmentId')}
        />
      </div>
      <TextField
        label='Website'
        type='url'
        placeholder='https://group.example.com'
        {...form.field('websiteUrl')}
      />
      <TextareaField
        label='Description'
        hint={`${description.length} of ${MAX_DESCRIPTION_LENGTH} characters`}
        maxLength={MAX_DESCRIPTION_LENGTH}
        {...form.field('description')}
      />
    </>
  )
}
