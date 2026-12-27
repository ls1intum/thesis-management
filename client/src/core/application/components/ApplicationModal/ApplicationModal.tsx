import { buttonAttributes } from '@tumaet/ui-react'
import { Link } from 'react-router'
import { ApplicantHeader } from '@/core/application/components/ApplicationData/ApplicantHeader'
import ApplicationData from '@/core/application/components/ApplicationData/ApplicationData'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'
import { Modal, ModalBody } from '@/core/ui/Modal'

interface IApplicationModalProps {
  application: IApplication | undefined
  onClose: () => void
  /** Applications are reviewed on their own page, not in this dialog. */
  allowReviews?: false
  allowEdit?: boolean
}

/** Shows students an application they submitted. */
const ApplicationModal = (props: IApplicationModalProps) => {
  const { application, onClose, allowEdit = false } = props

  return (
    <Modal
      title={application?.topic?.title ?? application?.thesisTitle ?? 'Application'}
      size='large'
      opened={Boolean(application)}
      onClose={onClose}
    >
      {application && (
        <ModalBody
          actions={
            allowEdit &&
            application.state === ApplicationState.NOT_ASSESSED && (
              <Link to={`/edit-application/${application.applicationId}`} {...buttonAttributes()}>
                Edit application
              </Link>
            )
          }
        >
          <ApplicantHeader application={application} />
          <div>
            <ApplicationData application={application} own />
          </div>
        </ModalBody>
      )}
    </Modal>
  )
}

export default ApplicationModal
