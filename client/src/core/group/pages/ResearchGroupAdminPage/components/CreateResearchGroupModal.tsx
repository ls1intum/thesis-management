import { Button } from '@tumaet/ui-react'
import { ResearchGroupFields } from '@/core/group/components/ResearchGroupForm/ResearchGroupFields'
import type { IResearchGroupPayload } from '@/core/group/components/ResearchGroupForm/useResearchGroupForm'
import {
  toPayload,
  useResearchGroupForm,
} from '@/core/group/components/ResearchGroupForm/useResearchGroupForm'
import { Modal, ModalBody } from '@/core/ui/Modal'

interface ICreateResearchGroupModalProps {
  opened: boolean
  onClose: () => void
  onSubmit: (payload: IResearchGroupPayload) => unknown
}

const CreateResearchGroupModal = (props: ICreateResearchGroupModalProps) => {
  const { opened, onClose, onSubmit } = props

  return (
    <Modal
      title='Create research group'
      size='medium'
      opened={opened}
      onClose={onClose}
      closeOnOutsideClick={false}
    >
      <CreateForm onSubmit={onSubmit} />
    </Modal>
  )
}

const CreateForm = ({ onSubmit }: Pick<ICreateResearchGroupModalProps, 'onSubmit'>) => {
  const form = useResearchGroupForm()

  return (
    <ModalBody
      unsaved={form.isDirty}
      submitting={form.submitting}
      onSubmit={form.onSubmit((values) => onSubmit(toPayload(values)))}
      actions={
        <Button type='submit' loading={form.submitting}>
          Create research group
        </Button>
      }
    >
      <ResearchGroupFields form={form} />
    </ModalBody>
  )
}

export default CreateResearchGroupModal
