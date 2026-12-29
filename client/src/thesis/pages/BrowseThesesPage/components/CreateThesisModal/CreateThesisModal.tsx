import { useEffect, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { useNavigate } from 'react-router'
import { languageOptions, thesisTypeOptions } from '@/core/config/options'
import type { ILightResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { useHasGroupAccess } from '@/core/hooks/authentication'
import { useForm } from '@/core/hooks/form'
import StudyProgramSelect from '@/core/organization/components/StudyProgramSelect'
import { useOrganization } from '@/core/organization/hooks/useOrganization'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { SearchSelectField } from '@/core/ui/SearchSelectField'
import { SelectField } from '@/core/ui/SelectField'
import { TextField } from '@/core/ui/TextField'
import type { IChosenStudents } from '@/core/user/components/PeopleField/StudentsField'
import { StudentsField } from '@/core/user/components/PeopleField/StudentsField'
import { UsersField } from '@/core/user/components/PeopleField/UsersField'
import { getDefaultLanguage } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import type { IThesis } from '@/thesis/requests/responses/thesis'

interface ICreateThesisModalProps {
  opened: boolean
  onClose: () => void
}

interface IThesisForm {
  title: string
  type: string | null
  language: string | null
  students: IChosenStudents
  studyProgramId: string | null
  supervisorIds: string[]
  examinerIds: string[]
  researchGroupId: string | null
}

const initialValues: IThesisForm = {
  title: '',
  type: null,
  language: getDefaultLanguage(),
  students: { userIds: [], usernames: [] },
  studyProgramId: null,
  supervisorIds: [],
  examinerIds: [],
  researchGroupId: null,
}

/** Form for a thesis that did not start with an application. */
const CreateThesisModal = ({ opened, onClose }: ICreateThesisModalProps) => (
  <Modal title='Create thesis' opened={opened} onClose={onClose} closeOnOutsideClick={false}>
    <CreateThesisForm />
  </Modal>
)

const CreateThesisForm = () => {
  const navigate = useNavigate()
  const hasAdminAccess = useHasGroupAccess('admin')
  const { studyPrograms } = useOrganization()
  /** `undefined` while they are loading. */
  const [researchGroups, setResearchGroups] = useState<ILightResearchGroup[]>()

  const { field, setLoadedValue, isDirty, submitting, onSubmit } = useForm({
    initialValues,
    validate: (values) => ({
      title: values.title.trim() ? undefined : 'Enter a title',
      type: values.type ? undefined : 'Choose a thesis type',
      language: values.language ? undefined : 'Choose a language',
      students:
        values.students.userIds.length + values.students.usernames.length > 0
          ? undefined
          : 'Choose at least one student',
      supervisorIds: values.supervisorIds.length > 0 ? undefined : 'Choose at least one supervisor',
      examinerIds: values.examinerIds.length > 0 ? undefined : 'Choose an examiner',
      researchGroupId: values.researchGroupId ? undefined : 'Choose a research group',
    }),
  })

  useEffect(
    () =>
      doRequest<PaginationResponse<ILightResearchGroup>>(
        '/v2/research-groups',
        { method: 'GET', requiresAuth: true, params: { page: 0, limit: -1 } },
        (response) => {
          if (!response.ok) {
            showSimpleError(getApiResponseErrorMessage(response))
            setResearchGroups([])
            return
          }

          const groups = response.data.content ?? []
          setResearchGroups(groups)
          if (groups.length === 1) {
            const [{ id, head }] = groups
            setLoadedValue('researchGroupId', id)
            setLoadedValue('examinerIds', head?.userId ? [head.userId] : [])
          }
        },
      ),
    [setLoadedValue],
  )

  const create = async (values: IThesisForm) => {
    const response = await doRequest<IThesis>('/v2/theses', {
      method: 'POST',
      requiresAuth: true,
      data: {
        thesisTitle: values.title,
        thesisType: values.type,
        language: values.language,
        studentIds: values.students.userIds,
        additionalStudentUsernames: values.students.usernames,
        supervisorIds: values.supervisorIds,
        examinerIds: values.examinerIds,
        researchGroupId: values.researchGroupId,
        studyProgramId: values.studyProgramId,
      },
    })

    if (response.ok) {
      void navigate(`/theses/${response.data.thesisId}`)
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  }

  return (
    <ModalBody
      unsaved={isDirty}
      submitting={submitting}
      onSubmit={onSubmit(create)}
      actions={
        <Button type='submit' loading={submitting}>
          Create thesis
        </Button>
      }
    >
      <TextField label='Title' required {...field('title')} />
      <SelectField label='Thesis type' required options={thesisTypeOptions()} {...field('type')} />
      <SelectField label='Language' required options={languageOptions()} {...field('language')} />
      <StudentsField label='Students' required {...field('students')} />
      <StudyProgramSelect
        label='Study program'
        hint="Leave empty to use the student's study program"
        studyPrograms={studyPrograms}
        {...field('studyProgramId')}
      />
      <UsersField
        label='Supervisors'
        required
        groups={['advisor', 'supervisor']}
        {...field('supervisorIds')}
      />
      <UsersField
        label='Examiner'
        required
        single
        groups={['supervisor']}
        knownUsers={researchGroups?.flatMap(({ head }) => head ?? [])}
        {...field('examinerIds')}
      />
      <SearchSelectField
        label='Research group'
        required
        disabled={!researchGroups || !hasAdminAccess}
        options={(researchGroups ?? []).map(({ id, name }) => ({ value: id, label: name }))}
        {...field('researchGroupId')}
      />
    </ModalBody>
  )
}

export default CreateThesisModal
