import { Button } from '@tumaet/ui-react'
import { useForm } from '@/core/hooks/form'
import { Modal, ModalBody } from '@/core/ui/Modal'
import type { IDirectoryPerson } from '@/core/user/components/KeycloakUserAutocomplete.tsx/KeycloakUserAutocomplete'
import KeycloakUserAutocomplete from '@/core/user/components/KeycloakUserAutocomplete.tsx/KeycloakUserAutocomplete'

interface IAddResearchGroupMemberModalProps {
  opened: boolean
  onClose: () => void
  groupName: string
  onAdd: (person: IDirectoryPerson) => unknown
}

const AddResearchGroupMemberModal = (props: IAddResearchGroupMemberModalProps) => {
  const { opened, onClose, groupName, onAdd } = props

  return (
    <Modal title={`Add member to ${groupName}`} opened={opened} onClose={onClose}>
      <AddForm onAdd={onAdd} />
    </Modal>
  )
}

const AddForm = ({ onAdd }: Pick<IAddResearchGroupMemberModalProps, 'onAdd'>) => {
  const form = useForm({
    initialValues: { person: null as IDirectoryPerson | null },
    validate: ({ person }) => ({ person: person ? undefined : 'Choose a person.' }),
  })

  return (
    <ModalBody
      onSubmit={form.onSubmit(({ person }) => person && onAdd(person))}
      actions={
        <Button type='submit' loading={form.submitting}>
          Add member
        </Button>
      }
    >
      <KeycloakUserAutocomplete
        label='Person'
        required
        hint='Search by name, username or email address. People who are already in a research group cannot be added.'
        {...form.field('person')}
      />
    </ModalBody>
  )
}

export default AddResearchGroupMemberModal
