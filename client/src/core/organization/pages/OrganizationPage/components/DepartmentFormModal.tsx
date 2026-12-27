import { Button } from '@tumaet/ui-react'
import { useForm } from '@/core/hooks/form'
import type { IDepartment, ISchool } from '@/core/organization/requests/responses/organization'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { TextField } from '@/core/ui/TextField'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

interface IDepartmentFormProps {
  school?: ISchool
  department?: IDepartment
  onClose: () => void
  onSaved: () => void
}

const DepartmentForm = ({ school, department, onClose, onSaved }: IDepartmentFormProps) => {
  const form = useForm({
    initialValues: {
      name: department?.name ?? '',
      abbreviation: department?.abbreviation ?? '',
      active: department?.active !== false,
    },
    validate: (values) => ({ name: values.name.trim() ? undefined : 'Enter a name.' }),
  })

  const onSubmit = form.onSubmit(async (values) => {
    if (!school) {
      return
    }

    const response = await doRequest<IDepartment>(
      department ? `/v2/departments/${department.id}` : '/v2/departments',
      {
        method: department ? 'PUT' : 'POST',
        requiresAuth: true,
        data: {
          schoolId: school.id,
          name: values.name,
          abbreviation: values.abbreviation || null,
          active: values.active,
        },
      },
    )

    if (response.ok) {
      showSimpleSuccess(department ? 'Department updated' : 'Department created')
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
            {department ? 'Save' : 'Create'}
          </Button>
        </>
      }
    >
      <TextField
        label='Name'
        placeholder='e.g. Computer Science'
        required
        {...form.field('name')}
      />
      <TextField label='Abbreviation' placeholder='e.g. CS' {...form.field('abbreviation')} />
      <CheckboxField
        label='Active'
        hint='Inactive departments cannot be selected anymore, but existing assignments are kept.'
        checked={form.values.active}
        onChange={(active) => form.setValue('active', active)}
      />
    </ModalBody>
  )
}

const DepartmentFormModal = ({ opened, ...props }: IDepartmentFormProps & { opened: boolean }) => (
  <Modal
    title={
      props.department ? 'Edit department' : `Add department to ${props.school?.name ?? 'school'}`
    }
    opened={opened}
    onClose={props.onClose}
  >
    <DepartmentForm {...props} />
  </Modal>
)

export default DepartmentFormModal
