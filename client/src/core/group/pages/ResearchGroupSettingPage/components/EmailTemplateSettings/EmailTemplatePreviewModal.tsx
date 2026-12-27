import { Button, buttonAttributes } from '@tumaet/ui-react'
import { Link } from 'react-router'
import type { IEmailTemplate } from '@/core/group/requests/responses/emailtemplate'
import { Loading } from '@/core/ui/Loading'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { EmailPreview } from './EmailPreview'
import classes from './EmailTemplateSettings.module.css'
import { useTemplateVariables } from './useTemplateVariables'

interface IEmailTemplatePreviewModalProps {
  opened: boolean
  onClose: () => void
  template: IEmailTemplate
  editPath: string
}

const EmailTemplatePreviewModal = (props: IEmailTemplatePreviewModalProps) => {
  const { opened, onClose, template, editPath } = props

  return (
    <Modal
      title={template.subject || 'Email without a subject'}
      size='large'
      opened={opened}
      onClose={onClose}
    >
      <ModalBody
        actions={
          <>
            <Button variant='outlined' severity='secondary' onClick={onClose}>
              Close
            </Button>
            <Link to={editPath} {...buttonAttributes()}>
              Edit template
            </Link>
          </>
        }
      >
        {template.description && <p className={classes.description}>{template.description}</p>}
        <Preview template={template} />
      </ModalBody>
    </Modal>
  )
}

/** Only there while the dialog is open, so that the list does not load the variables of all templates. */
const Preview = ({ template }: { template: IEmailTemplate }) => {
  const variables = useTemplateVariables(template.id)

  return variables ? (
    <div className={classes.paper}>
      <EmailPreview bodyHtml={template.bodyHtml ?? ''} variables={variables} />
    </div>
  ) : (
    <Loading>Loading preview</Loading>
  )
}

export default EmailTemplatePreviewModal
