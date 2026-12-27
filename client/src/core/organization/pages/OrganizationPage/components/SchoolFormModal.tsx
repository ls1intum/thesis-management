import { Button } from '@tumaet/ui-react'
import { useForm } from '@/core/hooks/form'
import type { ISchool } from '@/core/organization/requests/responses/organization'
import { isHttpUrl } from '@/core/organization/utils'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { TextField } from '@/core/ui/TextField'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

interface ISchoolFormProps {
  school?: ISchool
  onClose: () => void
  onSaved: () => void
}

const validateAbbreviation = (abbreviation: string) => {
  if (!abbreviation.trim()) {
    return 'Enter an abbreviation.'
  }
  return abbreviation.length > 50 ? 'Use at most 50 characters.' : undefined
}

const validateUrl = (url: string) =>
  isHttpUrl(url) ? undefined : 'Enter an address that starts with https:// or http://.'

const SchoolForm = ({ school, onClose, onSaved }: ISchoolFormProps) => {
  const form = useForm({
    initialValues: {
      name: school?.name ?? '',
      abbreviation: school?.abbreviation ?? '',
      websiteUrl: school?.websiteUrl ?? '',
      thesisPortalUrl: school?.thesisPortalUrl ?? '',
      active: school?.active !== false,
    },
    validate: (values) => ({
      name: values.name.trim() ? undefined : 'Enter a name.',
      abbreviation: validateAbbreviation(values.abbreviation),
      websiteUrl: validateUrl(values.websiteUrl),
      thesisPortalUrl: validateUrl(values.thesisPortalUrl),
    }),
  })

  const onSubmit = form.onSubmit(async (values) => {
    const response = await doRequest<ISchool>(school ? `/v2/schools/${school.id}` : '/v2/schools', {
      method: school ? 'PUT' : 'POST',
      requiresAuth: true,
      data: {
        name: values.name,
        abbreviation: values.abbreviation,
        websiteUrl: values.websiteUrl || null,
        thesisPortalUrl: values.thesisPortalUrl || null,
        active: values.active,
      },
    })

    if (response.ok) {
      showSimpleSuccess(school ? 'School updated' : 'School created')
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
            {school ? 'Save' : 'Create'}
          </Button>
        </>
      }
    >
      <TextField
        label='Name'
        placeholder='e.g. TUM School of Management'
        required
        {...form.field('name')}
      />
      <TextField
        label='Abbreviation'
        placeholder='e.g. MGT'
        required
        {...form.field('abbreviation')}
      />
      <TextField
        label='Website'
        placeholder='https://www.example.edu/'
        {...form.field('websiteUrl')}
      />
      <TextField
        label='Thesis portal'
        hint='Students of this school submit their final thesis here. Leave empty to use the default portal.'
        placeholder='https://portal.example.edu/'
        {...form.field('thesisPortalUrl')}
      />
      <CheckboxField
        label='Active'
        hint='Inactive schools cannot be selected anymore, but existing assignments are kept.'
        checked={form.values.active}
        onChange={(active) => form.setValue('active', active)}
      />
    </ModalBody>
  )
}

const SchoolFormModal = ({ opened, ...props }: ISchoolFormProps & { opened: boolean }) => (
  <Modal
    title={props.school ? 'Edit school' : 'Add school'}
    opened={opened}
    onClose={props.onClose}
  >
    <SchoolForm {...props} />
  </Modal>
)

export default SchoolFormModal
