import { Button } from '@tumaet/ui-react'
import { useForm } from '@/core/hooks/form'
import type { ISchool, IStudyProgram } from '@/core/organization/requests/responses/organization'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { SearchSelectField } from '@/core/ui/SearchSelectField'
import { TextField } from '@/core/ui/TextField'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

interface IStudyProgramFormProps {
  studyProgram?: IStudyProgram
  schools: ISchool[]
  onClose: () => void
  onSaved: () => void
}

const StudyProgramForm = (props: IStudyProgramFormProps) => {
  const { studyProgram, schools, onClose, onSaved } = props

  const form = useForm({
    initialValues: {
      name: studyProgram?.name ?? '',
      key: studyProgram?.key ?? '',
      schoolId: studyProgram?.school?.id ?? null,
      active: studyProgram?.active !== false,
    },
    validate: (values) => ({ name: values.name.trim() ? undefined : 'Enter a name.' }),
  })

  const onSubmit = form.onSubmit(async (values) => {
    const response = await doRequest<IStudyProgram>(
      studyProgram ? `/v2/study-programs/${studyProgram.id}` : '/v2/study-programs',
      {
        method: studyProgram ? 'PUT' : 'POST',
        requiresAuth: true,
        data: {
          name: values.name,
          key: values.key || null,
          schoolId: values.schoolId,
          active: values.active,
        },
      },
    )

    if (response.ok) {
      showSimpleSuccess(studyProgram ? 'Study program updated' : 'Study program created')
      onSaved()
      onClose()
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  })

  return (
    <ModalBody
      onSubmit={onSubmit}
      actions={
        <>
          <Button variant='outlined' severity='secondary' onClick={onClose}>
            Cancel
          </Button>
          <Button type='submit' loading={form.submitting}>
            {studyProgram ? 'Save' : 'Create'}
          </Button>
        </>
      }
    >
      <TextField label='Name' placeholder='e.g. Informatics' required {...form.field('name')} />
      <SearchSelectField
        label='School'
        hint='The school decides, for example, which portal students submit their thesis to.'
        placeholder='No school'
        options={schools
          .filter((school) => school.active !== false || school.id === form.values.schoolId)
          .map((school) => ({
            value: school.id,
            label: `${school.name} (${school.abbreviation})`,
          }))}
        {...form.field('schoolId')}
      />
      <TextField
        label='Key'
        hint='Stable identifier. Generated from the name when left empty.'
        placeholder='e.g. COMPUTER_SCIENCE'
        {...form.field('key')}
      />
      <CheckboxField
        label='Active'
        hint='Inactive study programs cannot be selected anymore, but existing assignments are kept.'
        checked={form.values.active}
        onChange={(active) => form.setValue('active', active)}
      />
    </ModalBody>
  )
}

const StudyProgramFormModal = ({
  opened,
  ...props
}: IStudyProgramFormProps & { opened: boolean }) => (
  <Modal
    title={props.studyProgram ? 'Edit study program' : 'Add study program'}
    opened={opened}
    onClose={props.onClose}
  >
    <StudyProgramForm {...props} />
  </Modal>
)

export default StudyProgramFormModal
