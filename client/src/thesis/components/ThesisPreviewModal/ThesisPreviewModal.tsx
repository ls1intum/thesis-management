import { buttonAttributes, EmptyState } from '@tumaet/ui-react'
import { Link } from 'react-router'
import { useThesis } from '@/core/hooks/fetcher'
import { Loading } from '@/core/ui/Loading'
import { Modal, ModalBody } from '@/core/ui/Modal'
import ThesisData from '@/thesis/components/ThesisData/ThesisData'

interface IThesisPreviewModalProps {
  thesisId: string | undefined
  opened: boolean
  onClose: () => void
}

/** The most important facts of a thesis and the comments of its supervisors, without leaving the page. */
const ThesisPreviewModal = ({ thesisId, opened, onClose }: IThesisPreviewModalProps) => {
  const thesis = useThesis(opened ? thesisId : undefined)

  return (
    <Modal title={thesis ? thesis.title : 'Thesis'} opened={opened} onClose={onClose} size='large'>
      <ModalBody
        actions={
          thesis && (
            <Link to={`/theses/${thesis.thesisId}`} {...buttonAttributes({})}>
              Open thesis
            </Link>
          )
        }
      >
        {thesis === undefined && <Loading>Loading the thesis</Loading>}
        {thesis === false && <EmptyState variant='plain' title='The thesis could not be loaded' />}
        {thesis && (
          <ThesisData
            thesis={thesis}
            additionalInformation={['info', 'abstract', 'state', 'keywords', 'supervisor-comments']}
          />
        )}
      </ModalBody>
    </Modal>
  )
}

export default ThesisPreviewModal
